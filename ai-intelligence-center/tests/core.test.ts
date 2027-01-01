import { describe, expect, it } from 'vitest'
import { advise, detectTasks, strongestPer, type AdviceModel } from '@/core/advice'
import { mergeCatalog, openAiGroups, parseArtificialAnalysis, parseModelsDev, parseOpenRouter, type CatalogModel } from '@/core/catalog'
import { isFollowUp, mentions, ruleImpact, sameEvent } from '@/core/cluster'
import { factQuestion, momentum, pickOpportunity } from '@/core/daily'
import { parseArticle, parseChangelog, parseDate, parseFeed, parseListing, robotsAllow } from '@/core/feeds'
import { dayStreak, emptyProgress, pickQuestions, schedule, updateProgress, type Candidate } from '@/core/learning'
import { isVisible, pickBriefing, relevance, urgency, varied, type EventSignals, type Preferences } from '@/core/relevance'
import { addDays, localDay, localHour, shouldRunScheduled, weekStart } from '@/core/time'

const now = new Date('2026-07-10T05:00:00Z')
const noPrefs: Preferences = { topics: {}, providers: {}, sources: {}, models: {}, focusTopics: [] }
const event = (x: Partial<EventSignals> = {}): EventSignals => ({ topics: [], models: [], providerId: null, sources: ['a'], sourceKind: 'onafhankelijk', impact: 'laag', ...x })
const spec = (slug: string) => ({ slug, scope: 'specifiek' as const }), gen = (slug: string) => ({ slug, scope: 'algemeen' as const })

describe('tijd', () => {
  it('draait om 06:00 Nederlandse tijd, zomer en winter', () => {
    const tz = 'Europe/Amsterdam'
    expect(shouldRunScheduled(new Date('2026-07-10T04:05:00Z'), tz, 6, false)).toBe(true)
    expect(shouldRunScheduled(new Date('2026-01-10T04:59:00Z'), tz, 6, false)).toBe(false)
    expect(shouldRunScheduled(new Date('2026-01-10T05:00:00Z'), tz, 6, false)).toBe(true)
    expect(shouldRunScheduled(new Date('2026-01-10T06:00:00Z'), tz, 6, true)).toBe(false)
    expect(localHour(new Date('2026-01-10T23:30:00Z'), tz)).toBe(0)
    expect(localDay(new Date('2026-01-10T23:30:00Z'), tz)).toBe('2026-01-11')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(weekStart('2026-07-12')).toBe('2026-07-06')
  })
})

describe('filters', () => {
  it('één OpenAI-onderwerp uit laat de andere ongemoeid', () => {
    const p = { ...noPrefs, topics: { 'chatgpt-voice': false } }
    expect(isVisible(event({ topics: [spec('chatgpt-voice')] }), p)).toBe(false)
    expect(isVisible(event({ topics: [spec('chatgpt-voice'), spec('gpt-modellen')] }), p)).toBe(true)
    expect(isVisible(event({ topics: [spec('chatgpt-memory')] }), p)).toBe(true)
    expect(isVisible(event({ topics: [spec('chatgpt-voice'), spec('chatgpt-algemeen')] }), p)).toBe(false)
    expect(isVisible(event({ topics: [spec('chatgpt-memory'), spec('chatgpt-algemeen')] }), { ...p, topics: { 'chatgpt-algemeen': false } })).toBe(true)
  })
  it('een uitgezet specifiek onderwerp komt niet terug via een algemeen onderwerp', () => {
    expect(isVisible(event({ topics: [spec('gpt-modellen'), gen('nieuwe-modellen')] }), { ...noPrefs, topics: { 'gpt-modellen': false } })).toBe(false)
    expect(isVisible(event({ topics: [spec('gpt-modellen'), gen('coding')] }), { ...noPrefs, topics: { coding: false } })).toBe(true)
  })
  it('niet gevolgde modellen, aanbieders en bronnen verdwijnen', () => {
    const p: Preferences = { ...noPrefs, models: { m1: { follow: 'niet_volgen', favorite: false } }, providers: { x: false }, sources: { a: false } }
    expect(isVisible(event({ sources: ['b'], models: ['m1'] }), p)).toBe(false)
    expect(isVisible(event({ sources: ['b'], models: ['m1', 'm2'] }), p)).toBe(true)
    expect(isVisible(event({ sources: ['b'], providerId: 'x' }), p)).toBe(false)
    expect(isVisible(event({ sources: ['a'] }), p)).toBe(false)
    expect(isVisible(event({ sources: ['a', 'b'] }), p)).toBe(true)
  })
  it('score stijgt met favoriet, focus en officiële bron', () => {
    const p: Preferences = { ...noPrefs, models: { m: { follow: null, favorite: true } }, focusTopics: ['rag'] }
    const r = relevance(event({ models: ['m'], topics: [gen('rag')], sourceKind: 'officieel', impact: 'hoog' }), p)
    expect(r.score).toBe(89)
    expect(r.reasons).toEqual(['Hoge impact', 'Officiële bron', 'Favoriet model', 'Jouw focusgebied'])
    expect(relevance(event(), p).score).toBe(20)
  })
  it('briefing spreidt over aanbieders, maar vult aan als er niets anders is', () => {
    const item = (score: number, providerId: string | null) => ({ score, providerId, publishedAt: 0 })
    const many = [90, 89, 88, 87, 86].map((s) => item(s, 'openai'))
    expect(pickBriefing([...many, item(50, 'google'), item(40, null)], 5).map((i) => i.score)).toEqual([90, 89, 88, 50, 40])
    expect(pickBriefing(many, 5)).toHaveLength(5)
  })
})

describe('volgorde van de briefing', () => {
  it('toont bovenaan verschillende aanbieders', () => {
    expect(varied(['a1', 'a2', 'b1', 'a3', 'c1'], (x) => x[0]!, 3)).toEqual(['a1', 'b1', 'c1', 'a2', 'a3'])
  })
  it('laat een grote release van vorige week voor een kleine paper van vandaag gaan', () => {
    expect(urgency(57, 7)).toBeGreaterThan(urgency(44, 0, { minorPaper: true }))
    expect(urgency(57, 1, { read: true })).toBeLessThan(urgency(40, 1))
  })
})

describe('dubbele berichten', () => {
  it('voegt dezelfde aankondiging samen', () => {
    expect(sameEvent('Introducing GPT-6', 'OpenAI launches GPT-6, its most capable model')).toBe(true)
    expect(sameEvent('Meta acquires robotics startup Example Robotics', 'Meta acquires Example Robotics, a robotics startup')).toBe(true)
  })
  it('houdt andere versies en andere onderwerpen apart', () => {
    expect(sameEvent('Introducing Claude Opus 5.5', 'Introducing Claude Opus 5.6')).toBe(false)
    expect(sameEvent('Introducing GPT-6', 'Introducing GPT-6 mini')).toBe(false)
    expect(sameEvent('OpenAI raises new funding round', 'OpenAI opens new office in Tokyo')).toBe(false)
  })
  it('herkent een vervolg', () => {
    expect(isFollowUp('Introducing GPT-6', 'Developers report how GPT-6 handles very large codebases in production')).toBe(true)
    expect(isFollowUp('Introducing GPT-6', 'Gemini 4 arrives')).toBe(false)
  })
  it('zoekt hele woorden en versies', () => {
    expect(mentions('the new gpt 5 model', 'gpt-5')).toBe(true)
    expect(mentions('the new GPT-5.5 model', 'gpt-5')).toBe(false)
    expect(mentions('the new GPT-5.5 model', 'gpt-*')).toBe(true)
    expect(mentions('storage solutions', 'rag')).toBe(false)
    expect(ruleImpact('Introducing GPT-6', true).impact).toBe('hoog')
    expect(ruleImpact('Our office in Tokyo', true).impact).toBe('laag')
  })
})

describe('bronnen lezen', () => {
  it('weigert extreem geneste pagina’s', () => { expect(() => parseArticle('<div>'.repeat(5000))).toThrow(/genest/) })
  it('RSS en Atom', () => {
    const rss = parseFeed('<rss><channel><item><title><![CDATA[A &amp; B]]></title><link>https://x.test/a?utm_source=q</link><pubDate>Fri, 10 Jul 2026 04:00:00 GMT</pubDate><description>&lt;p&gt;Hallo&lt;/p&gt;</description></item></channel></rss>', 'https://x.test')
    expect(rss[0]).toMatchObject({ title: 'A & B', url: 'https://x.test/a', excerpt: 'Hallo' })
    expect(rss[0]!.publishedAt?.toISOString()).toBe('2026-07-10T04:00:00.000Z')
    const atom = parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>T</title><link rel="self" href="/s"/><link rel="alternate" href="/a"/><updated>2026-07-01T00:00:00Z</updated></entry></feed>', 'https://x.test')
    expect(atom[0]!.url).toBe('https://x.test/a')
    expect(() => parseFeed('<html><body>Geblokkeerd</body></html>', 'https://x.test')).toThrow()
  })
  it('overzichtspagina', () => {
    const items = parseListing('<nav><a href="/news/menu-item-lang-genoeg">Menu item lang genoeg</a></nav><a href="/news/een"><h3>Een lange titel hier</h3><time>Jul 8, 2026</time></a><a href="/about/iets-anders">Over ons, een pagina</a><a href="/news">Alle nieuwsberichten</a>', 'https://x.test/news', '/news/', now)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ url: 'https://x.test/news/een', title: 'Een lange titel hier' })
    expect(items[0]!.publishedAt?.toISOString().slice(0, 10)).toBe('2026-07-08')
  })
  it('changelog met gedateerde kopjes', () => {
    const items = parseChangelog('<h1>Release notes</h1><p>Intro</p><h2>July 9, 2026</h2><h3>Nieuwe stem</h3><p>Tekst een.</p><h3>Projecten</h3><ul><li>Punt</li></ul><h2>July 1, 2026</h2><p>Losse tekst. Meer.</p>', 'https://x.test/notes', 'ChatGPT', now)
    expect(items.map((i) => i.title)).toEqual(['Nieuwe stem', 'Projecten', 'ChatGPT: Losse tekst.'])
    expect(items[1]).toMatchObject({ excerpt: 'Punt', url: 'https://x.test/notes#2026-07-09-projecten' })
  })
  it('datums zonder jaar vallen nooit in de toekomst', () => {
    expect(parseDate('Dec 12', now)?.getUTCFullYear()).toBe(2025)
    expect(parseDate('3 March 2026', now)?.toISOString().slice(0, 10)).toBe('2026-03-03')
    expect(parseDate('Version 4', now)).toBeNull()
  })
  it('artikel en robots.txt', () => {
    expect(parseArticle('<meta property="article:published_time" content="2026-07-01"><main><p>Hallo</p></main><footer>Weg</footer>')).toMatchObject({ text: 'Hallo' })
    const txt = 'User-agent: *\nDisallow: /prive\nAllow: /prive/open\n\nUser-agent: EvilBot\nDisallow: /'
    expect(robotsAllow(txt, '/prive/x', 'AIIntelligenceCenter')).toBe(false)
    expect(robotsAllow(txt, '/prive/open', 'AIIntelligenceCenter')).toBe(true)
    expect(robotsAllow(txt, '/nieuws', 'AIIntelligenceCenter')).toBe(true)
    expect(robotsAllow('User-agent: *\nDisallow:', '/', 'AIIntelligenceCenter')).toBe(true)
    expect(robotsAllow('User-agent: *\nDisallow: /*.pdf$', '/a.pdf', 'X')).toBe(false)
    expect(robotsAllow('User-agent: *\nDisallow: /*.pdf$', '/a.pdfx', 'X')).toBe(true)
  })
})

describe('catalogus', () => {
  const router = parseOpenRouter({ data: [
    { id: 'openai/gpt-9.1', name: 'OpenAI: GPT-9.1', context_length: 300000, architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] }, pricing: { prompt: '0.000002', completion: '0.00001' }, supported_parameters: ['tools'] },
    { id: 'openai/gpt-9.1:free', name: 'OpenAI: GPT-9.1 (free)', pricing: {} }, { id: 'nieuwlab/zoem-1', name: 'NieuwLab: Zoem 1', architecture: {}, pricing: { prompt: '0', completion: '0' } },
  ] }, now)
  const dev = parseModelsDev({ openai: { name: 'OpenAI', models: {
    a: { id: 'gpt-9.1', name: 'GPT-9.1', reasoning: true, tool_call: true, open_weights: false, release_date: '2026-06-01', modalities: { input: ['text'], output: ['text'] }, cost: { input: 2.5, output: 12 }, limit: { context: 300000 } },
    b: { id: 'gpt-9.1-2026-06-01', name: 'GPT-9.1 (2026-06-01)', cost: { input: 99, output: 99 }, limit: {} } } },
    nvidia: { name: 'Nvidia', models: { x: { id: 'deepseek-ai/deepseek-r9', name: 'DeepSeek R9' } } } })
  it('voegt bronnen samen, met voorrang voor de eerste', () => {
    const m = mergeCatalog([dev, router]), gpt = m.find((x) => x.id === 'openai/gpt-9-1')!
    expect(m.map((x) => x.id)).toEqual(['openai/gpt-9-1', 'nieuwlab/zoem-1'])
    expect(gpt).toMatchObject({ price: { input: 2.5, output: 12, platform: 'OpenAI' }, releaseDate: '2026-06-01', openness: 'gesloten', platforms: ['OpenAI', 'OpenRouter'] })
    expect(gpt.capabilities).toMatchObject({ redeneren: 'ondersteund', tools: 'ondersteund', lange_context: 'ondersteund', video_maken: 'niet_ondersteund', computer_use: 'onbekend' })
  })
  it('wat niet vermeld is, blijft onbekend', () => {
    const z = router.find((x) => x.provider === 'nieuwlab')!
    expect(z).toMatchObject({ context: null, price: null, openness: 'onbekend' })
    expect(Object.values(z.capabilities).every((v) => v === 'onbekend')).toBe(true)
  })
  it('koppelt benchmarks alleen bij exacte naam', () => {
    const r = parseArtificialAnalysis({ data: [{ slug: 'gpt-9-1', model_creator: { slug: 'openai' }, evaluations: { artificial_analysis_intelligence_index: 60.5, gpqa: 0.9 } }, { slug: 'gpt-9-1-high', model_creator: { slug: 'openai' }, evaluations: { gpqa: 1 } }] }, [{ id: 'openai/gpt-9-1', aliases: ['gpt-9.1'] }])
    expect(r.map((b) => [b.name, b.score])).toEqual([['Artificial Analysis Intelligence Index', 60.5], ['GPQA Diamond', 90]])
  })
  it('deelt OpenAI-modellen in', () => {
    const g = (id: string, categories: string[] = [], openness = 'gesloten') => openAiGroups({ id: `openai/${id}`, categories, openness })
    expect(g('gpt-5', ['llm', 'reasoning'])).toEqual(['Reasoning-modellen', 'GPT-modellen'])
    expect(g('gpt-realtime')).toEqual(['Realtime-modellen'])
    expect(g('gpt-oss-120b', [], 'open')).toEqual(['Open-weight modellen'])
    expect(g('sora-2')).toEqual(['Video-modellen'])
    expect(g('o3')).toEqual(['Reasoning-modellen'])
    expect(g('omni-moderation')).toEqual(['Gespecialiseerde API-modellen'])
  })
})

describe('advies', () => {
  const m = (id: string, x: Partial<AdviceModel>): AdviceModel => ({ id, name: id, provider: 'p', status: 'actief', openness: 'gesloten', context: 100_000, priceIn: null, priceOut: null, speed: null, intelligence: null, coding: null, reasoning: null, releaseDate: null, categories: ['llm'], capabilities: { tools: 'ondersteund' }, ...x })
  const cheap = m('goedkoop', { priceIn: 0.1, priceOut: 0.4, intelligence: 30 }), strong = m('sterk', { priceIn: 5, priceOut: 25, intelligence: 70 }), blind = m('onbekend', { capabilities: {} })
  it('volgt de prioriteit en eist bewezen mogelijkheden', () => {
    expect(advise([cheap, strong, blind], { tasks: ['agents'], priority: 'kosten', openOnly: false }).map((a) => a.model.id)).toEqual(['goedkoop', 'sterk'])
    expect(advise([cheap, strong], { tasks: ['agents'], priority: 'kwaliteit', openOnly: false })[0]!.model.id).toBe('sterk')
    expect(advise([cheap], { tasks: ['chat'], priority: 'kosten', openOnly: true })).toEqual([])
  })
  it('herkent taken en wijst geen totaalwinnaar aan', () => {
    expect(detectTasks('Ik wil facturen automatisch verwerken')).toEqual(['agents', 'beeld'])
    expect(detectTasks('hallo')).toEqual(['chat'])
    expect(strongestPer([cheap, strong]).map((s) => [s.label, s.ids])).toEqual([['Algemene intelligentie', ['sterk']], ['Laagste kosten bij veel gebruik', ['goedkoop']]])
  })
})

describe('leren', () => {
  it('herhaalt met groeiende tussenpozen en begint na een fout opnieuw', () => {
    expect(schedule(null, true, '2026-01-01')).toEqual({ box: 1, due: '2026-01-04' })
    expect(schedule(1, true, '2026-01-04')).toEqual({ box: 2, due: '2026-01-11' })
    expect(schedule(4, false, '2026-01-01')).toEqual({ box: 0, due: '2026-01-02' })
    expect(schedule(5, true, '2026-01-01').box).toBe(5)
  })
  it('een niveau omhoog na drie goede antwoorden op eigen niveau', () => {
    let p = emptyProgress()
    for (let i = 0; i < 3; i++) p = updateProgress(p, 1, 1)
    expect(p).toMatchObject({ level: 2, streak: 0, answered: 3, correct: 3 })
    let easy = emptyProgress(3)
    for (let i = 0; i < 5; i++) easy = updateProgress(easy, 1, 1)
    expect(easy.level).toBe(3)
    expect(updateProgress(p, 2, 0)).toMatchObject({ level: 2, streak: 0 })
  })
  it('kiest herhaling, nieuws en passend niveau', () => {
    const c = (id: string, topic: string, level: number, x: Partial<Candidate> = {}): Candidate => ({ id, topic, level, type: 'meerkeuze', fresh: false, seen: false, due: null, ...x })
    const all = [c('oud', 'a', 1, { seen: true, due: '2026-01-01' }), c('later', 'a', 1, { seen: true, due: '2026-02-01' }), c('nieuws', 'b', 4, { fresh: true }), c('c1', 'c', 1), c('c5', 'c', 5), c('d1', 'd', 1), c('e1', 'e', 1)]
    const ctx = { today: '2026-01-02', progress: {}, startLevel: 1, difficulty: 'adaptief' as const, count: 5 }
    const picked = pickQuestions(all, ctx)
    expect(picked.slice(0, 2)).toEqual(['oud', 'nieuws'])
    expect(new Set(picked)).toEqual(new Set(['oud', 'nieuws', 'c1', 'd1', 'e1']))
    expect(pickQuestions([c('later', 'a', 1, { seen: true, due: '2026-02-01' })], ctx)).toEqual(['later'])
  })
  it('telt de reeks', () => {
    expect(dayStreak(['2026-01-01', '2026-01-02'], '2026-01-03')).toBe(2)
    expect(dayStreak(['2026-01-01'], '2026-01-03')).toBe(0)
  })
})

describe('dagelijks', () => {
  it('feitenvraag klopt met de gegevens', () => {
    const f = (id: string, context: number, priceOut: number) => ({ id, name: id, context, priceIn: 1, priceOut, sourceUrl: 'u', sourceName: 's' })
    const models = [f('a', 100, 1), f('b', 200, 2), f('c', 400, 4), f('d', 401, 4.1)]
    for (const day of ['2026-01-01', '2026-01-02']) {
      const x = factQuestion(models, day)!
      const right = x.options[x.correct]!, set = models.filter((m) => x.options.includes(m.name))
      expect(right).toBe(x.question.includes('prijs') ? set.sort((p, r) => p.priceOut - r.priceOut)[0]!.name : set.sort((p, r) => r.context - p.context)[0]!.name)
    }
    expect(factQuestion(models.slice(0, 2), '2026-01-01')).toBeNull()
  })
  it('kans van de dag: nieuws gaat voor, soms buiten de focus', () => {
    const o = [{ id: 'in', focus: ['rag'], origin: 'basis', day: 'x' }, { id: 'uit', focus: ['vr'], origin: 'basis', day: 'x' }]
    const week = Array.from({ length: 8 }, (_, i) => pickOpportunity(o, ['rag'], addDays('2026-01-01', i)))
    expect(week.filter((x) => x === 'uit')).toHaveLength(2)
    expect(pickOpportunity([...o, { id: 'ai', focus: [], origin: 'ai', day: '2026-01-01' }], ['rag'], '2026-01-01')).toBe('ai')
  })
  it('momentum vraagt genoeg gegevens', () => {
    expect(momentum(2, 5, 50, 100).label).toBe('te weinig gegevens')
    expect(momentum(10, 10, 50, 100).label).toBe('stijgt')
    expect(momentum(5, 10, 50, 100).label).toBe('stabiel')
    expect(momentum(5, 0, 50, 100).label).toBe('nieuw')
  })
})
export type { CatalogModel }

describe('geleerd van echte bronnen', () => {
  it('verwante modellen en los nieuws over hetzelfde model blijven apart', () => {
    expect(sameEvent('Introducing Gemini 91 Live & Gemini 91 Live Translate', 'Introducing Gemini 91 Neon')).toBe(false)
    expect(sameEvent('GPT-91 Astra for Developers', 'The new ChatGPT for Financial Services gets smarter with GPT-91 Astra')).toBe(false)
    expect(isFollowUp('Claude in 2026', 'Claude in 2026: shares of 5')).toBe(false)
  })
  it('een kale modelnaam van de maker is een release, een beursgang niet', () => {
    expect(ruleImpact('Claude Opus 91 and Claude Sonnet 91', true).impact).toBe('hoog')
    expect(ruleImpact('Company announced an offering of 12 shares', true).impact).not.toBe('hoog')
  })
  it('datum naast de link en kop boven beschrijving', () => {
    const r = parseListing('<main><div><div>Dec 21, 2026</div><h2><a href="/changelog/a-b">Projects can message each other</a></h2></div><div><div>Dec 18, 2026</div><a href="/changelog/c-d"><p>A very long description that is longer than the title</p></a><h2><a href="/changelog/c-d">Short title here</a></h2></div></main>', 'https://x.test/changelog', '/changelog/', new Date('2027-01-01'))
    expect(r.map((i) => [i.title, i.publishedAt?.toISOString().slice(0, 10)])).toEqual([['Projects can message each other', '2026-12-21'], ['Short title here', '2026-12-18']])
  })
  it('changelog met maandkop en losse dagen', () => {
    const e = (d: string, t: string) => `<div><div>${d}</div><div><span>Feature</span><div><p>${t}</p></div></div></div>`
    const r = parseChangelog(`<h3>December, 2026</h3>${e('Dec 21', 'First thing works.')}${e('Dec 18', 'Second thing works.')}`, 'https://x.test/c', 'API', new Date('2027-01-01'))
    expect(r.map((i) => [i.title, i.publishedAt?.toISOString().slice(0, 10)])).toEqual([['API: First thing works.', '2026-12-21'], ['API: Second thing works.', '2026-12-18']])
  })
  it('een doorverkocht model hoort niet bij de verkoper', () => {
    const m = (id: string, name: string) => ({ [id]: { id, name, modalities: { input: ['text'], output: ['text'] } } })
    const r = parseModelsDev({ minimax: { name: 'MiniMax', models: { ...m('DeepSeek-Flash', 'DeepSeek V91 Flash'), ...m('MiniMax-M91', 'MiniMax-M91') } } })
    expect(r.map((x) => x.name)).toEqual(['MiniMax-M91'])
  })
})
