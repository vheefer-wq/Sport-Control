import { load } from 'cheerio'
import { XMLParser } from 'fast-xml-parser'

export interface Item { url: string; title: string; excerpt: string | null; content: string | null; publishedAt: Date | null }

/** Extreem diep geneste of reusachtige pagina's leggen een HTML-parser plat; zo'n pagina wordt geweigerd. */
function parse(html: string) {
  if (html.length > 6_000_000) throw new Error('De pagina is te groot om te lezen')
  let depth = 0
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)/gi)) {
    if (/^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|path|p|li|td|tr|use|circle|rect)$/i.test(m[2]!)) continue
    depth += m[1] ? -1 : 1
    if (depth > 3000) throw new Error('De pagina is te diep genest om te lezen')
  }
  return load(html)
}
export const plain = (html: string) => parse(`<div>${html.replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, ' $&')}</div>`).root().text().replace(/\s+/g, ' ').trim()
const arr = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])
const text = (v: unknown): string => typeof v === 'string' || typeof v === 'number' ? String(v) : v && typeof v === 'object' && '#text' in v ? String((v as Record<string, unknown>)['#text']) : ''
const when = (v: unknown): Date | null => { const d = new Date(text(v)); return text(v) && !Number.isNaN(d.getTime()) ? d : null }
const web = (url: string, base?: string): string | null => {
  try { const u = new URL(url, base); if (!/^https?:$/.test(u.protocol)) return null; u.hash = ''; for (const k of [...u.searchParams.keys()]) if (/^utm_/.test(k)) u.searchParams.delete(k); return u.href } catch { return null }
}

/** RSS 2.0, RSS 1.0 (RDF) en Atom. */
export function parseFeed(xml: string, base: string): Item[] {
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: true, htmlEntities: true }).parse(xml) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const entries = [...arr(doc.rss?.channel?.item), ...arr(doc['rdf:RDF']?.item), ...arr(doc.feed?.entry)]
  if (!doc.rss && !doc['rdf:RDF'] && !doc.feed) throw new Error('Geen geldige RSS- of Atom-feed')
  return entries.flatMap((e): Item[] => {
    const links = arr(e.link), link = links.map((l) => typeof l === 'string' ? l : l?.['@rel'] && l['@rel'] !== 'alternate' ? '' : l?.['@href'] ?? text(l)).find(Boolean) ?? text(e.guid)
    const url = web(String(link), base), title = plain(text(e.title))
    if (!url || !title) return []
    const full = plain(text(e['content:encoded']) || text(e.content)), short = plain(text(e.description) || text(e.summary))
    return [{ url, title, excerpt: (short || full).replace(/^arXiv:\S+ Announce Type: \S+ Abstract: /, '').slice(0, 800) || null, content: full.length > 400 ? full.slice(0, 14_000) : null, publishedAt: when(e.pubDate) ?? when(e.published) ?? when(e['dc:date']) ?? when(e.updated) }]
  })
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** Leest "December 12, 2026", "12 Dec 2026", "Dec 12" en "2026-12-12". Zonder jaar geldt de laatste keer dat die datum viel. */
export function parseDate(s: string, now: Date): Date | null {
  const t = s.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1')
  const iso = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(t)
  if (iso) return new Date(`${iso[1]}-${iso[2]}-${iso[3]}T12:00:00Z`)
  const m = /\b([a-z]{3,9})\.? (\d{1,2})(?:,? (20\d\d))?\b/.exec(t) ?? /\b(\d{1,2}) ([a-z]{3,9})\.?,?(?: (20\d\d))?\b/.exec(t)
  if (!m) return null
  const [mon, day] = /^\d/.test(m[1]!) ? [m[2]!, m[1]!] : [m[1]!, m[2]!]
  const month = MONTHS.indexOf(mon.slice(0, 3))
  if (month < 0 || Number(day) < 1 || Number(day) > 31) return null
  const make = (y: number) => new Date(Date.UTC(y, month, Number(day), 12))
  if (m[3]) return make(Number(m[3]))
  const d = make(now.getUTCFullYear())
  return d.getTime() > now.getTime() + 2 * 86_400_000 ? make(now.getUTCFullYear() - 1) : d
}

/** Overzichtspagina zonder feed: verzamelt links onder het opgegeven pad. */
export function parseListing(html: string, base: string, pathPrefix: string, now: Date): Item[] {
  const $ = parse(html), found = new Map<string, Item>(), headed = new Set<string>()
  const dateIn = (e: ReturnType<typeof $>) => parseDate((e.html() ?? '').replace(/<[^>]*>/g, ' ') + ' ' + (e.find('time').attr('datetime') ?? ''), now)
  $('script,style,nav,footer').remove()
  $('a[href]').each((_, el) => {
    const url = web($(el).attr('href') ?? '', base)
    if (!url) return
    const u = new URL(url)
    if (u.host !== new URL(base).host || !u.pathname.startsWith(pathPrefix) || u.pathname.replace(/\/$/, '').length <= pathPrefix.replace(/\/$/, '').length || /\/(page|tag|category|author)\//.test(u.pathname)) return
    const heading = $(el).find('h1,h2,h3,h4,h5').first().text() || $(el).attr('aria-label') || $(el).text()
    const title = plain(heading).slice(0, 220), strong = $(el).find('h1,h2,h3,h4,h5').length > 0 || $(el).parents('h1,h2,h3,h4,h5').length > 0
    if (title.length < 12) return
    // De datum staat vaak naast de link: kijk omhoog zolang het blok alleen over dit bericht gaat.
    let box = $(el), date = dateIn(box)
    for (let up = 0; !date && up < 5; up++) {
      box = box.parent() as typeof box
      if (!box.length || box.is('body,main') || box.find('a[href]').toArray().some((a) => { const o = web($(a).attr('href') ?? '', base); return o && o !== url && new URL(o).pathname.startsWith(pathPrefix) && new URL(o).pathname.split('/').length >= u.pathname.split('/').length })) break
      date = dateIn(box)
    }
    const old = found.get(url), better = !old || (strong && !headed.has(url)) || (strong === headed.has(url) && title.length > old.title.length)
    if (strong) headed.add(url)
    found.set(url, { url, title: better ? title : old!.title, excerpt: null, content: null, publishedAt: date ?? old?.publishedAt ?? null })
  })
  return [...found.values()]
}

const MONTH_DAY = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}$/i
/** Eén pagina met gedateerde kopjes, zoals release notes en een API-changelog. Elk blok wordt een bericht. */
export function parseChangelog(html: string, pageUrl: string, label: string, now: Date): Item[] {
  const $ = parse(html)
  $('script,style,nav,footer').remove()
  const blocks: { date: Date; level: number; title: string | null; text: string[] }[] = []
  let current: (typeof blocks)[number] | null = null, lastDate: { date: Date; level: number } | null = null, year: string | null = null
  const nodes = $('h1,h2,h3,h4,h5,time,p,li,td,div,span').toArray()
  for (const el of nodes) {
    const tag = el.tagName.toLowerCase()
    if (tag === 'div' || tag === 'span') {
      // OpenAI: een maandkop ("December, 2026") met losse dagen ("Dec 21") en een soort ("Feature") per bericht.
      if (!year || $(el).children().length) continue
      const s = $(el).text().trim()
      const d: Date | null = MONTH_DAY.test(s) ? parseDate(`${s}, ${year}`, now) : null
      if (d) { lastDate = { date: d, level: 6 }; current = { date: d, level: 6, title: null, text: [] }; blocks.push(current) }
      else if (lastDate && /^(feature|update|announcement|fix|deprecated|deprecation)$/i.test(s) && current?.text.length) { current = { date: lastDate.date, level: 6, title: null, text: [] }; blocks.push(current) }
      continue
    }
    const t = plain($(el).html() ?? '')
    if (!t) continue
    const month = /^h\d$/.test(tag) ? /^[A-Z][a-z]+,? (20\d\d)$/.exec(t) : null
    if (month) { year = month[1]!; current = null; lastDate = null; continue }
    const heading = /^h\d$/.test(tag) || tag === 'time', level = tag === 'time' ? 9 : Number(tag[1])
    const d = heading && t.length < 60 ? parseDate(t, now) : null
    if (d) { lastDate = { date: d, level }; current = { date: d, level, title: null, text: [] }; blocks.push(current) }
    else if (heading && lastDate && level > lastDate.level) {
      if (current && !current.title && !current.text.length) current.title = t
      else { current = { date: lastDate.date, level: lastDate.level, title: t, text: [] }; blocks.push(current) }
    } else if (!heading && current && !$(el).parents('li,td').length) current.text.push(t)
  }
  const seen = new Set<string>()
  return blocks.flatMap((b): Item[] => {
    const body = b.text.join(' ')
    if (!body && !b.title) return []
    const day = b.date.toISOString().slice(0, 10), title = b.title ?? `${label}: ${body.split(/(?<=[.!?])\s/)[0]!.slice(0, 140)}`
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, ''), url = `${pageUrl}#${day}-${slug}`
    if (seen.has(url)) return []
    seen.add(url)
    return [{ url, title, excerpt: body.slice(0, 800) || null, content: body.slice(0, 14_000) || null, publishedAt: b.date }]
  })
}

export function parseHackerNews(json: unknown): Item[] {
  const hits = (json as { hits?: Record<string, unknown>[] })?.hits
  if (!Array.isArray(hits)) throw new Error('Hacker News gaf een onverwacht antwoord')
  return hits.flatMap((h) => { const url = web(String(h.url ?? '')); return url && h.title ? [{ url, title: String(h.title), excerpt: null, content: null, publishedAt: when(h.created_at) }] : [] })
}
export function parseBrave(json: unknown): Item[] {
  const rows = (json as { results?: Record<string, unknown>[] })?.results
  if (!Array.isArray(rows)) throw new Error('Brave Search gaf een onverwacht antwoord')
  return rows.flatMap((r) => { const url = web(String(r.url ?? '')); return url && r.title ? [{ url, title: plain(String(r.title)), excerpt: plain(String(r.description ?? '')) || null, content: null, publishedAt: when(r.page_age) }] : [] })
}

/** Hoofdtekst en publicatiedatum van een artikelpagina. */
export function parseArticle(html: string): { text: string; publishedAt: Date | null; title: string | null } {
  const $ = parse(html)
  const meta = (n: string) => $(`meta[property="${n}"],meta[name="${n}"]`).attr('content')
  const ld = /"datePublished"\s*:\s*"([^"]+)"/.exec(html)?.[1]
  const publishedAt = when(meta('article:published_time') ?? meta('date') ?? ld ?? $('article time[datetime],main time[datetime]').first().attr('datetime'))
  const title = meta('og:title') ?? null
  $('script,style,nav,footer,header,aside,form,noscript,svg,button').remove()
  const root = $('article').first().text().length > 400 ? $('article').first() : $('main').first().text().length > 400 ? $('main').first() : $('body')
  return { text: plain(root.html() ?? '').slice(0, 14_000), publishedAt, title }
}

/** Mag deze pagina opgehaald worden? Langste regel wint, bij gelijke lengte wint toestaan. */
export function robotsAllow(txt: string, path: string, agent: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let open = false
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line)
    if (!m) continue
    const key = m[1]!.toLowerCase(), value = m[2]!.trim()
    if (key === 'user-agent') { if (!open) groups.push({ agents: [], rules: [] }); groups.at(-1)!.agents.push(value.toLowerCase()); open = true }
    else { open = false; if (value && groups.length) groups.at(-1)!.rules.push({ allow: key === 'allow', path: value }) }
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.toLowerCase().includes(a)))
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)
  const hit = rules.filter((r) => new RegExp('^' + r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$')).test(path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]
  return hit?.allow ?? true
}
