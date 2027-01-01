import { z } from 'zod'
import { hash } from '@/core/learning'
import { matchTopics } from '@/core/cluster'
import { getAi } from '@/server/ai'
import { ApiError, route } from '@/server/api'
import { q } from '@/server/db'

const expansion = z.object({ trefwoorden: z.array(z.string()).describe('5 tot 12 Engelse en Nederlandse zoektermen van 1 tot 3 woorden, specifiek voor dit onderwerp'), zoekvraag: z.string().describe('Korte Engelse zoekvraag') })

/** Nieuw onderwerp: zoektermen bepalen, zoekbronnen aanmaken en het bestaande archief direct doorzoeken. */
export const POST = route(z.object({ name: z.string().trim().min(3).max(80), keywords: z.array(z.string().trim().min(2).max(40)).max(12).default([]) }), async ({ user, body }) => {
  const slug = `eigen-${hash(user.id + body.name.toLowerCase()).toString(36)}`
  if ((await q('select 1 from news_topics where slug = $1', [slug])).length) throw new ApiError(409, 'Dit onderwerp bestaat al')
  if ((await q('select 1 from news_topics where user_id = $1', [user.id])).length >= 25) throw new ApiError(400, 'Je hebt al 25 eigen onderwerpen')
  const core = body.name.replace(/^(ai|kunstmatige intelligentie)\s+(voor|in|en|bij)\s+(de|het|een)?\s*/i, '').trim()
  let keywords = body.keywords, query = keywords[0] ?? core
  const ai = getAi()
  if (ai && !keywords.length) try {
    const r = await ai.generate({ schema: expansion, name: 'zoektermen', system: 'Je bedenkt zoektermen om AI-nieuws over een onderwerp te herkennen. Vermijd algemene termen zoals "AI".', prompt: body.name })
    keywords = r.trefwoorden.map((k) => k.toLowerCase().trim()).filter((k) => k.length > 1 && k !== 'ai').slice(0, 12); query = r.zoekvraag
  } catch (e) { console.error('zoektermen', e) }
  if (!keywords.length) keywords = [core.toLowerCase()]
  await q(`insert into news_topics (slug, name, keywords, scope, area, user_id) values ($1, $2, $3, 'algemeen', 'eigen', $4)`, [slug, body.name, keywords, user.id])
  const e = encodeURIComponent
  const sources = [
    [`hn-${slug}`, `Hacker News: ${body.name}`, 'hn', `https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=20&numericFilters=points%3E5&query=${e(`AI ${query}`)}`, 'https://news.ycombinator.com', 'gemeenschap'],
    [`arxiv-${slug}`, `arXiv: ${body.name}`, 'rss', `https://export.arxiv.org/api/query?sortBy=submittedDate&sortOrder=descending&max_results=10&search_query=${e(`all:"${query}" AND (cat:cs.AI OR cat:cs.LG OR cat:cs.CL)`)}`, 'https://arxiv.org', 'onafhankelijk'],
    ...(process.env.BRAVE_SEARCH_API_KEY ? [[`brave-${slug}`, `Zoeken: ${body.name}`, 'brave', `https://api.search.brave.com/res/v1/news/search?count=20&freshness=pw&q=${e(`AI ${query}`)}`, 'https://search.brave.com', 'onafhankelijk']] : []),
  ]
  for (const s of sources) await q(`insert into news_sources (id, name, type, url, homepage, kind, config, added_by) values ($1,$2,$3,$4,$5,$6,'{"limit":15}',$7) on conflict do nothing`, [...s, user.id])
  const events = await q<{ id: string; text: string }>(`select e.id, string_agg(a.title || '. ' || coalesce(a.excerpt, ''), ' ') as text from news_events e join news_articles a on a.event_id = e.id where e.first_seen_at > now() - interval '60 days' group by e.id`)
  const hits = events.filter((x) => matchTopics(x.text, [{ slug, keywords }]).length).map((x) => x.id)
  await q('insert into event_topics select unnest($1::uuid[]), $2 on conflict do nothing', [hits, slug])
  return { slug, keywords, found: hits.length, sources: sources.length }
}, ['onderwerp', 20, 3600])

export const DELETE = route(z.object({ slug: z.string() }), async ({ user, body }) => {
  const r = await q('delete from news_topics where slug = $1 and user_id = $2 returning slug', [body.slug, user.id])
  if (!r.length) throw new ApiError(404, 'Dit is geen eigen onderwerp')
  // De gevonden berichten blijven bewaard, dus de zoekbronnen gaan alleen uit.
  await q(`update news_sources set active = false where id in ('hn-' || $1, 'arxiv-' || $1, 'brave-' || $1)`, [body.slug])
})
