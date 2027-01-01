import 'server-only'
import { lookup } from 'node:dns/promises'
import ipaddr from 'ipaddr.js'
import { robotsAllow } from '@/core/feeds'

export const AGENT = 'AIIntelligenceCenter'
const HEADERS = { 'User-Agent': `${AGENT}/1.0 (persoonlijke nieuwslezer)`, 'Accept-Language': 'en,nl;q=0.8' }
const MAX_BYTES = 12_000_000

/** Alleen openbare adressen. Gebruikers kunnen zelf bronnen toevoegen, dus interne adressen zijn verboden. */
export async function assertPublic(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Alleen webadressen zijn toegestaan')
  if (url.username || url.password || (url.port && !['80', '443'].includes(url.port))) throw new Error('Dit adres is niet toegestaan')
  if (process.env.HTTPS_PROXY && !ipaddr.isValid(url.hostname.replace(/^\[|\]$/g, '')) && url.hostname.includes('.')) return // de proxy lost namen op
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const ips = ipaddr.isValid(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  if (!ips.length || ips.some((ip) => ipaddr.process(ip).range() !== 'unicast')) throw new Error('Dit adres is niet openbaar')
}

const nextSlot = new Map<string, number>()
/** Hooguit één verzoek per seconde per website. */
async function waitTurn(host: string) {
  const now = Date.now(), at = Math.max(now, nextSlot.get(host) ?? 0)
  nextSlot.set(host, at + 1000)
  if (at > now) await new Promise((r) => setTimeout(r, at - now))
}

export type Fetcher = (url: string, init?: { headers?: Record<string, string>; accept?: string }) => Promise<string>

/** Volgt doorverwijzingen zelf, zodat elk tussenadres gecontroleerd wordt. */
export const fetchText: Fetcher = async (input, init) => {
  let url = new URL(input)
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url)
    await waitTurn(url.host)
    const same = url.origin === new URL(input).origin
    const res = await fetch(url, { headers: { ...HEADERS, Accept: init?.accept ?? '*/*', ...(same ? init?.headers : {}) }, redirect: 'manual', signal: AbortSignal.timeout(20_000), cache: 'no-store' })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location')!, url); continue }
    if (!res.ok) throw new HttpError(res.status, url.host)
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) { size += c.length; if (size > MAX_BYTES) throw new Error('Het antwoord is te groot'); chunks.push(c) }
    return Buffer.concat(chunks).toString('utf8')
  }
  throw new Error('Te veel doorverwijzingen')
}
export class HttpError extends Error {
  constructor(public status: number, host: string) {
    super(`${host} gaf status ${status}${status === 403 || status === 429 ? ' (weigert automatische verzoeken)' : ''}`)
  }
}

const robots = new Map<string, { at: number; txt: string }>()
/** Gewone webpagina: eerst robots.txt. Is die onbereikbaar, dan halen we niets op. */
export async function fetchPage(input: string, get: Fetcher = fetchText): Promise<string> {
  const url = new URL(input)
  let r = robots.get(url.origin)
  if (!r || Date.now() - r.at > 3_600_000) {
    let txt = ''
    try { txt = await get(`${url.origin}/robots.txt`) } catch (e) {
      if (!(e instanceof HttpError) || e.status >= 500 || e.status === 429) throw new Error(`robots.txt van ${url.host} is niet bereikbaar`, { cause: e })
    }
    robots.set(url.origin, r = { at: Date.now(), txt })
  }
  if (!robotsAllow(r.txt, url.pathname + url.search, AGENT)) throw new Error(`${url.host} staat automatisch ophalen niet toe (robots.txt)`)
  return get(input, { accept: 'text/html' })
}

export function errorText(e: unknown): string {
  const err = e as Error & { cause?: { code?: string } }
  if (err?.name === 'TimeoutError') return 'Geen antwoord binnen 20 seconden'
  if (err?.message === 'fetch failed') return `Niet bereikbaar${err.cause?.code ? ` (${err.cause.code})` : ''}`
  return err?.message?.slice(0, 300) ?? 'Onbekende fout'
}
