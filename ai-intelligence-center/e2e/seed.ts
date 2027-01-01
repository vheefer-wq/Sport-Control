/** Testdata voor de e2e-test. Alle namen en berichten zijn verzonnen; dit komt nooit in de app zelf. */
import { getDb, q } from '../src/server/db'
import { HttpError, type Fetcher } from '../src/server/fetch'
import type { Ai } from '../src/server/ai'
import { runSync, startSync } from '../src/server/sync/run'

const now = new Date(), stamp = (h: number) => new Date(now.getTime() - h * 3_600_000).toUTCString()
const rss = (items: [string, string, number][]) => `<rss><channel>${items.map(([t, u, h]) => `<item><title>${t}</title><link>${u}</link><pubDate>${stamp(h)}</pubDate><description>${t}. Test description in English.</description></item>`).join('')}</channel></rss>`
const model = (id: string, name: string, p: string, o: string, ctx: number, tools = true) => ({ id, name, created: Math.floor(now.getTime() / 1000) - 86_400 * 3, context_length: ctx, architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] }, pricing: { prompt: p, completion: o }, supported_parameters: tools ? ['tools', 'reasoning', 'structured_outputs'] : [] })
const get: Fetcher = async (url) => {
  if (url.endsWith('/robots.txt')) throw new HttpError(404, 'x')
  if (url.includes('openrouter.ai')) return JSON.stringify({ data: [model('openai/gpt-91', 'OpenAI: GPT-91', '0.000002', '0.00001', 400000), model('openai/gpt-91-mini', 'OpenAI: GPT-91 mini', '0.0000002', '0.000001', 400000), model('anthropic/claude-test-91', 'Anthropic: Claude Test 91', '0.000003', '0.000015', 1000000), model('google/gemini-91', 'Google: Gemini 91', '0.000001', '0.000005', 2000000), model('testbedrijf/nieuw-1', 'Testbedrijf: Nieuw 1', '0.0000001', '0.0000002', 32000, false)] })
  if (url.includes('openai.com/news/rss')) return rss([['Introducing GPT-91 for ChatGPT', 'https://openai.com/index/gpt-91', 3], ['ChatGPT voice mode gets live translation', 'https://openai.com/index/voice', 4], ['Deep research now connects to company files', 'https://openai.com/index/dr', 30]])
  if (url.includes('techcrunch')) return rss([['OpenAI launches GPT-91 with longer context', 'https://techcrunch.com/gpt-91', 5], ['Anthropic releases Claude Test 91 for coding agents', 'https://techcrunch.com/claude', 8], ['Google Gemini 91 adds video understanding', 'https://techcrunch.com/gemini', 20], ['New RAG benchmark for enterprise search', 'https://techcrunch.com/rag', 26]])
  throw new HttpError(503, new URL(url).host)
}
const text = 'Dit is een testzin die ongeveer zo lang is als een gewone zin in de uitleg, zodat de opmaak te beoordelen is.'
const ai: Ai = { model: 'test', generate: async (r) => {
  const title = /<titel>(.*?)<\/titel>/s.exec(r.prompt)?.[1] ?? /title="([^"]+)"/.exec(r.prompt)?.[1]
  if (r.name === 'nieuwskaart') return r.schema.parse({ over_ai: true, titel: `Testbericht: ${title ?? 'nieuw model beschikbaar'}`, samenvatting: text, wat_gebeurd: text, wat_nieuw: text, waarom_belangrijk: text, wat_verandert: text, mogelijkheden: text, voor_bedrijven: text, praktisch: text, risicos: text, voor_wie: 'Ontwikkelaars en consultants', stappen: ['Open de instellingen', 'Zet de functie aan'], voorbeeld: text, beschikbaarheid: 'Niet vermeld in de bron', soort: 'feit', impact: 'hoog', impact_reden: 'nieuw hoofdmodel', onderwerpen: ['rag', 'ai-agents'] }) as never
  throw new Error('Niet nagebootst in de test')
} }
await q('insert into user_settings (user_id, focus) values ($1, $2) on conflict do nothing', [process.env.E2E_USER, ['rag']])
await runSync((await startSync('handmatig'))!, { get, ai, now })
await q(`update synchronization_logs set finished_at = coalesce(finished_at, now())`)
await (await getDb()).close()
