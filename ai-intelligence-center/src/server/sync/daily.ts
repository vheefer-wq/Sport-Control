import 'server-only'
import { z } from 'zod'
import { factQuestion, pickOpportunity } from '@/core/daily'
import { pickBriefing, urgency } from '@/core/relevance'
import { addDays, dayNumber } from '@/core/time'
import { source, type Ai } from '../ai'
import { q } from '../db'
import { errorText } from '../fetch'
import { allUsers, eventsFor, getSettings } from '../queries'

/** Zet de briefing klaar uit de laatste twee weken: belangrijk en vers eerst, wat je al las zakt weg. */
export async function buildBriefing(user: string, day: string, now: Date): Promise<number> {
  const s = await getSettings(user), all = (await eventsFor(user, 14, now)).filter((e) => !e.baseline)
  const at = (e: (typeof all)[number]) => (e.published_at ?? e.first_seen_at).getTime()
  const rank = (e: (typeof all)[number]) => urgency(e.score + (e.status === 'verwerkt' ? 5 : 0), (now.getTime() - at(e)) / 86_400_000, { read: e.read, major: e.impact === 'hoog', minorPaper: e.impact === 'laag' && e.articles.every((a) => a.source_id === 'arxiv') })
  const picked = pickBriefing(all.map((e) => ({ id: e.id, score: rank(e), providerId: e.provider_id ?? e.articles[0]?.source_id ?? null, publishedAt: at(e) })), s.news_per_day)
  const opps = await q<{ id: string; focus: string[]; origin: string; day: string }>(`select id, focus, origin, to_char(created_at, 'YYYY-MM-DD') as day from opportunities`)
  const lessons = await q<{ slug: string }>('select slug from learning_topics order by position')
  await q(`insert into daily_briefings (user_id, day, event_ids, opportunity_id, lesson_slug) values ($1, $2, $3::uuid[], $4, $5)
    on conflict (user_id, day) do update set event_ids = excluded.event_ids, opportunity_id = excluded.opportunity_id, created_at = now()`,
  [user, day, picked.map((p) => p.id), pickOpportunity(opps, s.focus, day), lessons[dayNumber(day) % lessons.length]?.slug ?? null])
  return picked.length
}
export async function buildBriefings(day: string, now: Date): Promise<{ summary: string }> {
  const users = await allUsers()
  let n = 0
  for (const u of users) n += await buildBriefing(u, day, now)
  return { summary: users.length ? `${n} berichten klaargezet` : 'Nog geen gebruiker aangemeld' }
}

const questionSchema = z.object({ vragen: z.array(z.object({
  onderwerp: z.string(), niveau: z.number().int(), soort: z.enum(['meerkeuze', 'waar_onwaar', 'situatie', 'open']), vraag: z.string(),
  opties: z.array(z.string()).describe('Vier opties bij meerkeuze en situatie, anders leeg'), goed: z.number().int().describe('Index van de goede optie vanaf 0. Bij waar_onwaar: 0 is waar, 1 is niet waar. Bij open: 0'),
  modelantwoord: z.string().describe('Alleen bij open, anders leeg'), uitleg: z.string(), extra: z.string(), praktijk: z.string(), bericht: z.number().int().describe('Nummer van het bericht') })) })

/** Nieuwe vragen: één uit de catalogus (altijd) en drie uit het nieuws (met AI). */
export async function buildQuestions(ai: Ai | null, day: string): Promise<{ summary: string; errors: string[] }> {
  let made = 0
  const errors: string[] = []
  const facts = await q<{ id: string; name: string; context: number | null; priceIn: number | null; priceOut: number | null; sourceUrl: string; sourceName: string }>(`select m.id, m.name, m.context_window context, p.input_usd "priceIn", p.output_usd "priceOut", m.source_url "sourceUrl", m.source_name "sourceName"
    from ai_models m join providers pr on pr.id = m.provider_id and pr.is_seed left join lateral (select * from model_pricing where model_id = m.id order by valid_from desc, id desc limit 1) p on true where m.status = 'actief' and 'llm' = any(m.categories)`)
  const f = factQuestion(facts, day)
  if (f) made += (await q(`insert into quiz_questions (id, topic_slug, level, type, question, options, correct_index, explanation, extra, example, source_title, source_url, origin) values ($1,$2,$3,'modelvergelijking',$4,$5::jsonb,$6,$7,$8,$9,$10,$11,'catalogus') on conflict do nothing returning id`,
    [f.id, f.topic, f.level, f.question, JSON.stringify(f.options), f.correct, f.explanation, f.extra, f.example, f.sourceTitle, f.sourceUrl])).length
  // Prijzen en contextvensters veranderen; na twee weken komt zo'n vraag niet meer terug.
  await q(`update quiz_questions set active = false where origin = 'catalogus' and id < $1`, [`catalogus-${addDays(day, -14)}`])
  if (ai && !(await q(`select 1 from quiz_questions where id like $1 limit 1`, [`nieuws-${day}-%`])).length) {
    const events = await q<{ id: string; card: Record<string, unknown>; url: string; name: string }>(`select e.id, e.card, a.url, s.name from news_events e join news_articles a on a.event_id = e.id and a.is_primary join news_sources s on s.id = a.source_id
      where e.status = 'verwerkt' and e.ai_relevant and e.processed_at > now() - interval '30 hours' and not exists (select 1 from quiz_questions x where x.event_id = e.id) order by (e.impact = 'hoog') desc, (e.impact = 'gemiddeld') desc, e.published_at desc limit 5`)
    const topics = await q<{ slug: string; name: string }>('select slug, name from learning_topics')
    if (events.length) try {
      const r = await ai.generate({ schema: questionSchema, name: 'vragen', effort: 'medium',
        system: 'Je maakt precies drie kennisvragen die begrip toetsen, geen trivia zoals datums. Verschillende soorten en niveaus (1 beginner tot 5 architect). Foute opties zijn geloofwaardig maar duidelijk onjuist. De uitleg zegt waarom het goede antwoord klopt.',
        prompt: `Onderwerpen: ${topics.map((t) => `${t.slug} (${t.name})`).join(', ')}\n\n${events.map((e, i) => source(JSON.stringify(e.card), `nummer="${i + 1}"`)).join('\n')}` })
      for (const [i, v] of r.vragen.slice(0, 3).entries()) {
        const e = events[v.bericht - 1], opts = v.soort === 'waar_onwaar' ? ['Waar', 'Niet waar'] : v.opties
        const closed = v.soort !== 'open'
        if (!e || !topics.some((t) => t.slug === v.onderwerp) || v.niveau < 1 || v.niveau > 5 || (closed && (!opts[v.goed] || opts.length < 2 || new Set(opts).size !== opts.length)) || (!closed && !v.modelantwoord)) continue
        await q(`insert into quiz_questions (id, topic_slug, level, type, question, options, correct_index, model_answer, explanation, extra, example, source_title, source_url, event_id, origin) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,'ai') on conflict do nothing`,
          [`nieuws-${day}-${i + 1}`, v.onderwerp, v.niveau, v.soort, v.vraag, closed ? JSON.stringify(opts) : null, closed ? v.goed : null, closed ? null : v.modelantwoord, v.uitleg, v.extra, v.praktijk, e.name, e.url, e.id])
        made++
      }
    } catch (e) { errors.push(`Vragen: ${errorText(e)}`) }
  }
  return { summary: `${made} nieuwe kennisvragen`, errors }
}

const opportunitySchema = z.object({
  zinvol: z.boolean().describe('Is er een kans die iemand echt kan bouwen?'), bericht: z.number().int(), titel: z.string(), wat: z.string(), automatiseert: z.string(), technologie: z.string(), model_eisen: z.string(), probleem: z.string(), stappen: z.array(z.string()),
  kosten: z.string().describe('Kostenposten. Bedragen alleen als ze in de bron staan.'), waarde: z.string(), voorbeeld: z.string(), moeilijkheid: z.enum(['laag', 'gemiddeld', 'hoog']), focus: z.array(z.string()), taken: z.array(z.enum(['chat', 'coding', 'agents', 'rag', 'documenten', 'beeld', 'beeld_maken', 'video_maken', 'audio', 'redeneren'])),
})
const forecastSchema = z.object({ inleiding: z.string(), verwachtingen: z.array(z.object({ stelling: z.string(), onderbouwing: z.string(), zekerheid: z.enum(['laag', 'gemiddeld', 'hoog']), berichten: z.array(z.number().int()) })) })

export async function buildExtras(ai: Ai, day: string): Promise<{ summary: string; errors: string[] }> {
  const errors: string[] = [], made: string[] = []
  const events = await q<{ id: string; card: Record<string, unknown>; url: string; name: string; title_nl: string }>(`select e.id, e.card, e.title_nl, a.url, s.name from news_events e join news_articles a on a.event_id = e.id and a.is_primary join news_sources s on s.id = a.source_id
    where e.status = 'verwerkt' and e.ai_relevant and e.processed_at > now() - interval '14 days' order by e.processed_at desc limit 40`)
  const id = `nieuws-${day}`
  if (events.length && !(await q('select 1 from opportunities where id = $1', [id])).length) try {
    const focus = await q<{ slug: string; name: string }>(`select slug, name from news_topics where scope = 'algemeen' and user_id is null`)
    const recent = events.slice(0, 12)
    const r = await ai.generate({ schema: opportunitySchema, name: 'kans', effort: 'medium',
      system: 'Je kiest de beste toepassing die iemand met de nieuwste ontwikkelingen kan bouwen of uitproberen, bij voorkeur voor consultancy, agents, Copilot Studio, Power Platform, RAG, VR-training of operationele processen. Kies iets anders als dat duidelijk beter is. Wees eerlijk over moeite en kosten.',
      prompt: `Focus-slugs: ${focus.map((f) => `${f.slug} (${f.name})`).join(', ')}\n\n${recent.map((e, i) => source(JSON.stringify(e.card), `nummer="${i + 1}"`)).join('\n')}` })
    const e = recent[r.bericht - 1]
    if (r.zinvol && e) {
      const content = { what: r.wat, technology: r.technologie, modelNeeds: r.model_eisen, problem: r.probleem, how: r.stappen, costs: r.kosten, value: r.waarde, example: r.voorbeeld, automates: r.automatiseert, tasks: r.taken }
      await q(`insert into opportunities (id, title, content, focus, difficulty, origin, event_id, source_title, source_url) values ($1,$2,$3::jsonb,$4,$5,'ai',$6,$7,$8) on conflict do nothing`, [id, r.titel, JSON.stringify(content), r.focus.filter((f) => focus.some((x) => x.slug === f)), r.moeilijkheid, e.id, e.name, e.url])
      made.push('één nieuwe kans')
    }
  } catch (e) { errors.push(`Kans: ${errorText(e)}`) }
  const last = (await q<{ day: string }>('select day from radar_forecasts order by day desc limit 1'))[0]?.day
  if (events.length >= 10 && (!last || last <= addDays(day, -7))) try {
    const r = await ai.generate({ schema: forecastSchema, name: 'vooruitblik', effort: 'medium', system: 'Je geeft drie tot vijf voorzichtige verwachtingen voor de komende zes maanden, alleen op basis van de berichten. Noem per verwachting de nummers van de berichten. Het zijn voorspellingen, geen feiten.',
      prompt: events.map((e, i) => source(`${e.title_nl}\n${String(e.card.samenvatting)}`, `nummer="${i + 1}"`)).join('\n') })
    const content = { ...r, verwachtingen: r.verwachtingen.map((v) => ({ ...v, berichten: v.berichten.flatMap((n) => events[n - 1] ? [{ id: events[n - 1]!.id, titel: events[n - 1]!.title_nl }] : []) })).filter((v) => v.berichten.length) }
    await q('insert into radar_forecasts (day, content, ai_model) values ($1, $2::jsonb, $3) on conflict do nothing', [day, JSON.stringify(content), ai.model])
    made.push('een vooruitblik')
  } catch (e) { errors.push(`Vooruitblik: ${errorText(e)}`) }
  return { summary: made.length ? `Gemaakt: ${made.join(' en ')}` : 'Niets nieuws nodig', errors }
}
