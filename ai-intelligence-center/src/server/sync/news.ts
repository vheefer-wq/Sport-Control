import 'server-only'
import { parseArticle, parseBrave, parseChangelog, parseFeed, parseHackerNews, parseListing, type Item } from '@/core/feeds'
import { q } from '../db'
import { errorText, fetchPage, type Fetcher } from '../fetch'

export interface Source { id: string; name: string; type: 'rss' | 'html' | 'changelog' | 'hn' | 'brave'; url: string; kind: string; provider_id: string | null; config: { prefix?: string; limit?: number; label?: string; requireAi?: boolean }; baseline_done: boolean }
const DAY = 86_400_000
const ABOUT_AI = /\b(ai|a\.i\.|artificial intelligence|machine learning|llms?|gpt|agents?|agentic|neural|deep learning|generative|nemotron|robot\w*|model)\b/i

export async function readSource(s: Source, get: Fetcher, now: Date): Promise<Item[]> {
  switch (s.type) {
    case 'rss': return parseFeed(await get(s.url, { accept: 'application/rss+xml, application/atom+xml, application/xml' }), s.url)
    case 'html': return parseListing(await fetchPage(s.url, get), s.url, s.config.prefix ?? new URL(s.url).pathname, now)
    case 'changelog': return parseChangelog(await fetchPage(s.url, get), s.url, s.config.label ?? s.name, now)
    case 'hn': return parseHackerNews(JSON.parse(await get(s.url)))
    case 'brave': {
      const key = process.env.BRAVE_SEARCH_API_KEY
      if (!key) throw new Error('BRAVE_SEARCH_API_KEY ontbreekt')
      return parseBrave(JSON.parse(await get(s.url, { headers: { 'X-Subscription-Token': key }, accept: 'application/json' })))
    }
  }
}

/** Bewaart wat nieuw is. Berichten zonder datum van de eerste keer zijn mogelijk oud en tellen niet als nieuws van vandaag. */
async function store(s: Source, items: Item[], now: Date): Promise<number> {
  const limit = s.config.limit ?? 30
  const rows = items.filter((i) => (!i.publishedAt || (i.publishedAt.getTime() > now.getTime() - 45 * DAY && i.publishedAt.getTime() < now.getTime() + DAY)) && (!s.config.requireAi || ABOUT_AI.test(`${i.title} ${i.excerpt ?? ''}`)))
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)).slice(0, limit)
    .map((i) => ({ url: i.url, title: i.title.slice(0, 400), excerpt: i.excerpt, content: i.content, published: i.publishedAt?.toISOString() ?? null, baseline: !i.publishedAt && !s.baseline_done }))
  const added = await q(`insert into news_articles (source_id, url, title, excerpt, content, published_at, baseline) select $2, url, title, excerpt, content, published, baseline
    from jsonb_to_recordset($1::jsonb) as x(url text, title text, excerpt text, content text, published timestamptz, baseline boolean) on conflict (url) do nothing returning id`, [JSON.stringify(rows), s.id])
  return added.length
}

export async function syncNews(get: Fetcher, now: Date, timeLeft: () => number): Promise<{ summary: string; errors: string[]; unfinished: boolean }> {
  // Wat het langst niet gelukt is eerst, zodat een volle tijdslimiet niet steeds dezelfde bron treft.
  const sources = await q<Source>('select * from news_sources where active order by last_attempt_at nulls first, id')
  const errors: string[] = []
  let added = 0, ok = 0, skipped = 0
  const queue = [...sources]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      if (timeLeft() < 0) { skipped++; continue }
      if (s.type === 'brave' && !process.env.BRAVE_SEARCH_API_KEY) continue
      try {
        const items = await readSource(s, get, now)
        if (!items.length) throw new Error('Geen berichten gevonden; de pagina is mogelijk veranderd')
        added += await store(s, items, now)
        ok++
        await q('update news_sources set last_attempt_at = now(), last_success_at = now(), last_error = null, baseline_done = true where id = $1', [s.id])
      } catch (e) {
        errors.push(`${s.name}: ${errorText(e)}`)
        await q('update news_sources set last_attempt_at = now(), last_error = $2 where id = $1', [s.id, errorText(e)])
      }
    }
  }))
  return { summary: `${ok} van ${sources.length} bronnen gelezen, ${added} nieuwe berichten`, errors, unfinished: skipped > 0 }
}

/** Zoekt datum en tekst op bij berichten van overzichtspagina's. Lukt dat niet, dan blijft de datum onbekend. */
export async function enrich(get: Fetcher, timeLeft: () => number, max = 40): Promise<{ summary: string }> {
  const rows = await q<{ id: string; url: string }>(`select id, url from (select a.id, a.url, row_number() over (partition by a.source_id order by a.fetched_at desc, a.ctid) n from news_articles a join news_sources s on s.id = a.source_id
    where s.type = 'html' and s.active and a.content is null and a.fetched_at > now() - interval '3 days') x where n <= 8 order by n limit $1`, [max])
  let done = 0
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let r = rows.shift(); r; r = rows.shift()) {
      if (timeLeft() < 0) return
      try {
        const a = parseArticle(await fetchPage(r.url, get))
        await q(`update news_articles set content = $2, excerpt = coalesce(excerpt, left($2, 500)), published_at = coalesce(published_at, $3), baseline = baseline and coalesce(published_at, $3) is null where id = $1`, [r.id, a.text, a.publishedAt?.toISOString() ?? null])
        done++
      } catch { await q(`update news_articles set content = '' where id = $1`, [r.id]) }
    }
  }))
  return { summary: `${done} artikelpagina's gelezen` }
}
