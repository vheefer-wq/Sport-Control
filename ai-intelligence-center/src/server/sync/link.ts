import 'server-only'
import { z } from 'zod'
import { isFollowUp, matchTopics, mentions, ruleImpact, sameEvent, similarity } from '@/core/cluster'
import { parseArticle } from '@/core/feeds'
import { isVisible, relevance, urgency } from '@/core/relevance'
import { source, type Ai } from '../ai'
import { q } from '../db'
import { errorText, fetchPage, type Fetcher } from '../fetch'
import { allUsers, loadPreferences, recentEvents, toSignals } from '../queries'

const DAY = 86_400_000
interface Article { id: string; source_id: string; title: string; kind: string; provider_id: string | null; published_at: Date | null; fetched_at: Date; baseline: boolean }
interface Known { id: string; titles: string[]; sources: string[]; at: number; official: boolean; status: string }

/** Voegt berichten over hetzelfde samen. De officiële bron wordt de hoofdbron, ook als die later binnenkomt. */
export async function clusterArticles(): Promise<{ summary: string }> {
  const fresh = await q<Article>(`select a.id, a.source_id, a.title, s.kind, s.provider_id, a.published_at, a.fetched_at, a.baseline from news_articles a join news_sources s on s.id = a.source_id
    where a.event_id is null order by (s.kind = 'officieel') desc, coalesce(a.published_at, a.fetched_at)`)
  const known: Known[] = (await q<{ id: string; titles: string[]; sources: string[]; at: Date; official: boolean; status: string }>(`select e.id, array_agg(a.title) titles, array_agg(a.source_id) sources, coalesce(e.published_at, e.first_seen_at) at, e.source_kind = 'officieel' official, e.status
    from news_events e join news_articles a on a.event_id = e.id where coalesce(e.published_at, e.first_seen_at) > now() - interval '50 days' group by e.id`)).map((k) => ({ ...k, at: k.at.getTime() }))
  let merged = 0
  for (const a of fresh) {
    const at = (a.published_at ?? a.fetched_at).getTime(), official = a.kind === 'officieel'
    // Eén bron plaatst zelden twee keer hetzelfde: daar moet de titel vrijwel gelijk zijn.
    const hit = known.find((k) => Math.abs(k.at - at) <= 4 * DAY && k.titles.some((t) => k.sources.includes(a.source_id) ? similarity(t, a.title) >= 0.9 : sameEvent(t, a.title)))
    if (hit) {
      merged++
      const lead = official && !hit.official
      hit.titles.push(a.title); hit.sources.push(a.source_id)
      if (lead) await q('update news_articles set is_primary = false where event_id = $1', [hit.id])
      await q('update news_articles set event_id = $2, is_primary = $3 where id = $1', [a.id, hit.id, lead])
      if (lead) {
        hit.official = true
        const i = ruleImpact(a.title, true)
        await q(`update news_events set title = $2, source_kind = $3, provider_id = coalesce($4, provider_id), impact = case when status = 'verwerkt' then impact else $5 end, impact_reason = case when status = 'verwerkt' then impact_reason else $6 end where id = $1`, [hit.id, a.title, a.kind, a.provider_id, i.impact, i.reason])
      }
      continue
    }
    const earlier = known.filter((k) => k.at < at && k.at > at - 45 * DAY && k.titles.some((t) => isFollowUp(t, a.title))).sort((x, y) => y.at - x.at)[0]
    const i = ruleImpact(a.title, official)
    const [e] = await q<{ id: string }>(`insert into news_events (title, source_kind, provider_id, impact, impact_reason, follow_up_of, published_at, first_seen_at, baseline) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [a.title, a.kind, a.provider_id, i.impact, i.reason, earlier?.id ?? null, a.published_at?.toISOString() ?? null, a.fetched_at.toISOString(), a.baseline])
    await q('update news_articles set event_id = $2, is_primary = true where id = $1', [a.id, e!.id])
    known.push({ id: e!.id, titles: [a.title], sources: [a.source_id], at, official, status: 'nieuw' })
  }
  return { summary: `${fresh.length - merged} gebeurtenissen, ${merged} dubbele berichten samengevoegd` }
}

const OPENAI = ['chatgpt', 'openai', 'gpt-*', 'gpt-oss', 'sora', 'dall-e']

/** Koppelt gebeurtenissen aan onderwerpen en modellen op basis van titel en inleiding. */
export async function linkEvents(ids?: string[]): Promise<{ summary: string }> {
  const events = await q<{ id: string; provider_id: string | null; text: string }>(`select e.id, e.provider_id, string_agg(a.title || '. ' || coalesce(left(a.excerpt, 600), ''), ' ') as text from news_events e join news_articles a on a.event_id = e.id
    where ${ids ? 'e.id = any($1)' : `$1::uuid[] is null and e.first_seen_at > now() - interval '3 days'`} group by e.id`, [ids ?? null])
  const topics = await q<{ slug: string; keywords: string[]; area: string }>('select slug, keywords, area from news_topics')
  const models = (await q<{ id: string; name: string; aliases: string[]; provider_id: string }>('select id, name, aliases, provider_id from ai_models'))
    .map((m) => ({ ...m, terms: [...new Set([m.name, ...m.aliases])].filter((t) => t.length >= 6 || (t.length >= 2 && /\d/.test(t) && /[a-z]/i.test(t))) }))
  const et: object[] = [], em: object[] = [], ep: object[] = []
  for (const e of events) {
    const openai = e.provider_id === 'openai' || OPENAI.some((k) => mentions(e.text, k))
    for (const t of matchTopics(e.text, topics.filter((t) => t.area !== 'openai' || openai))) et.push({ e: e.id, k: t.slug })
    // Een aankondiging van een aanbieder gaat over zijn eigen modellen, niet over die waarmee hij vergelijkt.
    const own = models.filter((m) => m.terms.some((t) => mentions(e.text, t)))
    const hits = e.provider_id && own.some((m) => m.provider_id === e.provider_id) ? own.filter((m) => m.provider_id === e.provider_id) : own
    for (const m of hits.slice(0, 12)) em.push({ e: e.id, k: m.id })
    const makers = new Set(hits.map((m) => m.provider_id))
    if (!e.provider_id && (makers.size === 1 || (openai && !makers.size))) ep.push({ e: e.id, k: makers.size ? [...makers][0] : 'openai' })
  }
  await q('insert into event_topics select e, k from jsonb_to_recordset($1::jsonb) as x(e uuid, k text) on conflict do nothing', [JSON.stringify(et)])
  await q('insert into event_models select e, k from jsonb_to_recordset($1::jsonb) as x(e uuid, k text) on conflict do nothing', [JSON.stringify(em)])
  await q('update news_events n set provider_id = x.k from jsonb_to_recordset($1::jsonb) as x(e uuid, k text) where n.id = x.e and n.provider_id is null', [JSON.stringify(ep)])
  return { summary: `${et.length} onderwerpen en ${em.length} modellen gekoppeld` }
}

export const cardSchema = z.object({
  over_ai: z.boolean().describe('Gaat dit echt over AI?'),
  titel: z.string(), samenvatting: z.string().describe('Twee of drie zinnen'),
  wat_gebeurd: z.string(), wat_nieuw: z.string(), waarom_belangrijk: z.string(), wat_verandert: z.string(), mogelijkheden: z.string(), voor_bedrijven: z.string(),
  praktisch: z.string().describe('Wat de lezer hier direct mee kan'), risicos: z.string(), voor_wie: z.string(),
  stappen: z.array(z.string()).describe('Korte stappen om het zelf te gebruiken. Leeg als de bron dat niet mogelijk maakt.'),
  voorbeeld: z.string().describe('Een praktisch voorbeeld, herkenbaar als voorbeeld'),
  beschikbaarheid: z.string().describe('Per abonnement of platform, of "Niet vermeld in de bron"'),
  soort: z.enum(['feit', 'mening', 'voorspelling', 'gerucht', 'onderzoek']),
  impact: z.enum(['hoog', 'gemiddeld', 'laag']), impact_reden: z.string(),
  onderwerpen: z.array(z.string()).describe('Alleen slugs uit de lijst'),
})
export type Card = z.infer<typeof cardSchema>

/** Maakt één Nederlandse informatiekaart uit alle artikelen over de gebeurtenis. */
export async function explainEvent(id: string, ai: Ai, get: Fetcher): Promise<void> {
  const articles = await q<{ id: string; url: string; title: string; excerpt: string | null; content: string | null; name: string; kind: string; type: string; published_at: Date | null }>(
    `select a.id, a.url, a.title, a.excerpt, a.content, a.published_at, s.name, s.kind, s.type from news_articles a join news_sources s on s.id = a.source_id where a.event_id = $1 order by a.is_primary desc, (s.kind = 'officieel') desc limit 4`, [id])
  if (!articles.length) throw new Error('Geen artikelen bij dit bericht')
  await q('update news_events set attempts = attempts + 1 where id = $1', [id])
  const main = articles[0]!
  if (main.content === null && main.type !== 'changelog') {
    try { main.content = parseArticle(await fetchPage(main.url, get)).text; await q('update news_articles set content = $2 where id = $1', [main.id, main.content]) } catch { /* dan alleen de inleiding uit de feed */ }
  }
  const topics = await q<{ slug: string; name: string; area: string }>('select slug, name, area from news_topics where user_id is null')
  const card = await ai.generate({
    schema: cardSchema, name: 'nieuwskaart',
    system: `Je maakt van een nieuwsbericht een informatiekaart voor iemand die AI-expert wil worden en werkt met agents, automatisering, Copilot Studio en Power Platform.
Elk veld is een of twee korte alinea's zonder opmaak. Vertaal, kopieer geen zinnen. Zeg bij een claim van de maker dat de maker dit zegt.
"mogelijkheden", "voor_bedrijven" en "praktisch" mogen redeneren vanuit de feiten; maak dan duidelijk dat het een mogelijkheid is.
Impact: hoog = belangrijke modelrelease of doorbraak; gemiddeld = interessante nieuwe toepassing; laag = kleine update.
Soort: gerucht als niemand het officieel bevestigt, mening bij opinie, onderzoek bij een paper.`,
    prompt: `Onderwerpen:\n${topics.map((t) => `${t.slug}: ${t.name}${t.area === 'openai' ? ' (alleen OpenAI)' : ''}`).join('\n')}\n\n${articles.map((a, i) =>
      source(`${a.title}\n\n${(a.content || a.excerpt || 'Alleen de titel is beschikbaar.').slice(0, i ? 3000 : 12_000)}`, `naam="${a.name}" type="${a.kind}" datum="${a.published_at?.toISOString().slice(0, 10) ?? 'onbekend'}"`)).join('\n\n')}`,
  })
  await q(`update news_events set status = 'verwerkt', title_nl = $2, summary_nl = $3, card = $4::jsonb, content_kind = $5, impact = $6, impact_reason = $7, ai_relevant = $8, ai_model = $9, processed_at = now() where id = $1`,
    [id, card.titel, card.samenvatting, JSON.stringify(card), card.soort, card.impact, card.impact_reden, card.over_ai, ai.model])
  const slugs = card.onderwerpen.filter((s) => topics.some((t) => t.slug === s))
  await q('insert into event_topics select $1::uuid, unnest($2::text[]) on conflict do nothing', [id, slugs])
}

/** Kiest wat er door de AI gaat: alleen wat iemand wil zien, belangrijkste eerst, tot het daglimiet. */
export async function explainBest(ai: Ai, get: Fetcher, now: Date, timeLeft: () => number): Promise<{ summary: string; errors: string[]; unfinished: boolean }> {
  const max = Math.max(1, Number(process.env.AI_MAX_ITEMS) || 15)
  const [{ n } = { n: 0 }] = await q<{ n: number }>(`select count(*)::int n from news_events where processed_at > now() - interval '20 hours'`)
  const users = await allUsers(), prefs = await Promise.all(users.map(loadPreferences))
  const open = (await recentEvents(14, now)).filter((e) => e.status === 'nieuw' && e.attempts < 3 && !e.baseline)
  const ranked = open.flatMap((e) => {
    const s = toSignals(e), seen = prefs.length ? prefs.filter((p) => isVisible(s, p)) : []
    if (prefs.length && !seen.length) return []
    return [{ e, score: urgency(Math.max(...(seen.length ? seen : [{ topics: {}, providers: {}, sources: {}, models: {}, focusTopics: [] }]).map((p) => relevance(s, p).score)), (now.getTime() - (e.published_at ?? e.first_seen_at).getTime()) / 86_400_000, { major: e.impact === 'hoog', minorPaper: e.impact === 'laag' && e.articles.every((a) => a.source_id === 'arxiv') }) }]
  }).sort((a, b) => b.score - a.score).slice(0, Math.max(0, max - n))
  const errors: string[] = []
  let done = 0, skipped = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let r = ranked.shift(); r; r = ranked.shift()) {
      if (timeLeft() < 0) { skipped++; continue }
      try { await explainEvent(r.e.id, ai, get); done++ } catch (e) { errors.push(`${r.e.title.slice(0, 60)}: ${errorText(e)}`) }
    }
  }))
  return { summary: `${done} berichten in het Nederlands uitgelegd`, errors, unfinished: skipped > 0 }
}
