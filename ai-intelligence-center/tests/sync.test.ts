import { afterAll, beforeAll, expect, it } from 'vitest'
import { openDb, q, useDb, type Db } from '@/server/db'
import { HttpError, type Fetcher } from '@/server/fetch'
import { useAi, type Ai } from '@/server/ai'
import { eventsFor, getModel } from '@/server/queries'
import { runSync, startSync } from '@/server/sync/run'
import type { Card } from '@/server/sync/link'

/** Hele keten op een echte Postgres, met nagemaakte antwoorden van buiten. De namen zijn verzonnen. */
const USER = '00000000-0000-0000-0000-0000000000aa'
const now = new Date(), stamp = (h: number) => new Date(now.getTime() - h * 3_600_000).toUTCString()
const rss = (items: [string, string, number][]) => `<rss><channel>${items.map(([t, u, h]) => `<item><title>${t}</title><link>${u}</link><pubDate>${stamp(h)}</pubDate><description>${t} beschrijving</description></item>`).join('')}</channel></rss>`
let price = '0.000002'
const get: Fetcher = async (url) => {
  if (url.endsWith('/robots.txt')) throw new HttpError(404, 'x')
  if (url.includes('openrouter.ai')) return JSON.stringify({ data: [
    { id: 'openai/gpt-91', name: 'OpenAI: GPT-91', context_length: 400000, architecture: { input_modalities: ['text'], output_modalities: ['text'] }, pricing: { prompt: price, completion: '0.00001' }, supported_parameters: ['tools'] },
    { id: 'anthropic/claude-test-91', name: 'Anthropic: Claude Test 91', context_length: 100000, architecture: { input_modalities: ['text'], output_modalities: ['text'] }, pricing: { prompt: '0.000001', completion: '0.000002' }, supported_parameters: [] },
    { id: 'google/gemini-91', name: 'Google: Gemini 91', context_length: 1000000, architecture: { input_modalities: ['text'], output_modalities: ['text'] }, pricing: { prompt: '0.000001', completion: '0.00005' }, supported_parameters: [] }] })
  if (url.includes('openai.com/news/rss')) return rss([['Introducing GPT-91', 'https://openai.com/index/gpt-91', 3], ['ChatGPT voice gets a new mode', 'https://openai.com/index/voice', 4]])
  if (url.includes('techcrunch')) return rss([['OpenAI launches GPT-91 with longer context', 'https://techcrunch.com/gpt-91', 5], ['Startup raises funding for warehouse robots', 'https://techcrunch.com/robots', 6]])
  throw new HttpError(503, new URL(url).host)
}
const card: Card = { over_ai: true, titel: 'Titel NL', samenvatting: 'S', wat_gebeurd: 'a', wat_nieuw: 'b', waarom_belangrijk: 'c', wat_verandert: 'd', mogelijkheden: 'e', voor_bedrijven: 'f', praktisch: 'g', risicos: 'h', voor_wie: 'i', stappen: [], voorbeeld: 'j', beschikbaarheid: 'k', soort: 'feit', impact: 'hoog', impact_reden: 'r', onderwerpen: ['rag', 'bestaat-niet'] }
let db: Db
beforeAll(async () => {
  db = await openDb(process.env.TEST_DATABASE_URL ? { url: process.env.TEST_DATABASE_URL } : {})
  useDb(db); useAi(null)
  await q('insert into user_settings (user_id) values ($1)', [USER])
})
afterAll(() => db.close())
const run = async (ai: Ai | null = null) => runSync((await startSync('handmatig'))!, { get, ai, now })

it('verzamelt, ontdubbelt en maakt een briefing, ook zonder AI', async () => {
  const r = await run()
  expect(r.status).toBe('deels')
  expect(r.errors.some((e) => e.startsWith('MIT Technology Review'))).toBe(true)
  const events = await eventsFor(USER, 3)
  expect(events).toHaveLength(3)
  const gpt = events.find((e) => e.title === 'Introducing GPT-91')!
  expect(gpt.articles.map((a) => a.source)).toEqual(['OpenAI News', 'TechCrunch AI'])
  expect(gpt).toMatchObject({ impact: 'hoog', provider_id: 'openai', title_nl: null })
  expect(gpt.models.map((m) => m.id)).toEqual(['openai/gpt-91'])
  const [b] = await q<{ event_ids: string[]; opportunity_id: string }>('select * from daily_briefings')
  expect(b!.event_ids[0]).toBe(gpt.id)
  expect(b!.opportunity_id).toBeTruthy()
  expect(r.steps.find((s) => s.name === 'Nederlandse uitleg maken')).toMatchObject({ status: 'overgeslagen' })
  expect(await q(`select 1 from quiz_questions where origin = 'catalogus'`)).toHaveLength(1)
})

it('is herhaalbaar en houdt prijshistorie bij', async () => {
  price = '0.000003'
  await run()
  expect(await q('select 1 from news_articles')).toHaveLength(4)
  expect(await q(`select 1 from model_pricing where model_id = 'openai/gpt-91'`)).toHaveLength(2)
  expect((await q<{ field: string }>('select field from model_changes')).map((c) => c.field)).toEqual(['prijs'])
  const m = (await getModel(USER, 'openai/gpt-91'))!
  expect(m).toMatchObject({ input_usd: 3, is_new: false })
  expect(m.capabilities).toMatchObject({ tools: 'ondersteund', computer_use: 'onbekend' })
})

it('niet volgen verbergt nieuws, maar bewaart het', async () => {
  await q(`insert into user_model_preferences (user_id, model_id, follow) values ($1, 'openai/gpt-91', 'niet_volgen')`, [USER])
  expect((await eventsFor(USER, 3)).some((e) => e.title.includes('GPT-91'))).toBe(false)
  await q('update user_model_preferences set follow = null')
  expect((await eventsFor(USER, 3)).some((e) => e.title.includes('GPT-91'))).toBe(true)
})

it('verwerkt met AI en negeert onbekende onderwerpen en foute vragen', async () => {
  const ai: Ai = { model: 'test', generate: async (r) => r.schema.parse(
    r.name === 'nieuwskaart' ? card
      : r.name === 'vragen' ? { vragen: [{ onderwerp: 'rag', niveau: 2, soort: 'meerkeuze', vraag: 'V?', opties: ['a', 'b'], goed: 1, modelantwoord: '', uitleg: 'u', extra: 'e', praktijk: 'p', bericht: 1 }, { onderwerp: 'rag', niveau: 2, soort: 'meerkeuze', vraag: 'Fout', opties: ['a'], goed: 4, modelantwoord: '', uitleg: 'u', extra: 'e', praktijk: 'p', bericht: 1 }] }
        : { zinvol: true, bericht: 1, titel: 'Kans', wat: '', automatiseert: '', technologie: '', model_eisen: '', probleem: '', stappen: [], kosten: '', waarde: '', voorbeeld: '', moeilijkheid: 'laag', focus: ['rag'], taken: ['chat'] }) as never }
  const r = await run(ai)
  expect(r.steps.find((s) => s.name === 'Nederlandse uitleg maken')!.summary).toBe('3 berichten in het Nederlands uitgelegd')
  const e = (await eventsFor(USER, 3))[0]!
  expect(e).toMatchObject({ title_nl: 'Titel NL', status: 'verwerkt' })
  expect(e.topics.some((t) => t.slug === 'rag')).toBe(true)
  expect((await q<{ id: string }>(`select id from quiz_questions where origin = 'ai'`))).toHaveLength(1)
  expect(await q(`select 1 from opportunities where origin = 'ai'`)).toHaveLength(1)
})

it('nooit twee synchronisaties tegelijk, en een vastgelopen run blokkeert niet', async () => {
  const id = await startSync('handmatig')
  expect(id).toBeTruthy()
  expect(await startSync('planning')).toBeNull()
  await q(`update synchronization_logs set heartbeat_at = now() - interval '7 minutes' where id = $1`, [id])
  expect(await startSync('planning')).toBeTruthy()
  expect((await q<{ status: string }>('select status from synchronization_logs where id = $1', [id]))[0]!.status).toBe('mislukt')
})
