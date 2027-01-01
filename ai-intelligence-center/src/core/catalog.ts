/** Zet openbare modelcatalogi om naar één vorm. Wat de bron niet vermeldt, blijft onbekend. */
export const CAPABILITIES = {
  redeneren: 'Redeneren', programmeren: 'Programmeren', beeld_begrijpen: 'Afbeeldingen begrijpen', beeld_maken: 'Afbeeldingen genereren',
  video_begrijpen: 'Video begrijpen', video_maken: 'Video genereren', audio_begrijpen: 'Audio begrijpen', audio_maken: 'Audio genereren',
  documenten: 'Documenten analyseren', lange_context: 'Lange context (vanaf 200.000 tokens)', tools: 'Toolgebruik', computer_use: 'Computer use',
  agentic: 'Agentic workflows', function_calling: 'Function calling',
} as const
export type Capability = keyof typeof CAPABILITIES
export type Value = 'ondersteund' | 'niet_ondersteund' | 'onbekend'

export const CATEGORIES = {
  llm: 'Large Language Models', reasoning: 'Reasoning', coding: 'Coding', multimodaal: 'Multimodaal', image: 'Image generation', video: 'Video generation',
  audio: 'Audio en spraak', stt_tts: 'Speech-to-text en text-to-speech', embedding: 'Embedding', reranking: 'Reranking', open_weight: 'Open-weight',
  agentic: 'Agents en agentic', vision: 'Vision', robotics: 'Robotics', specialized: 'Gespecialiseerd',
} as const
export type Category = keyof typeof CATEGORIES

export interface CatalogModel {
  id: string; provider: string; providerName: string; name: string; aliases: string[]; family: string | null; description: string | null
  releaseDate: string | null; lastUpdated: string | null; knowledge: string | null
  status: 'actief' | 'verouderd' | 'uitgefaseerd' | 'onbekend'; openness: 'open' | 'gesloten' | 'onbekend'; api: 'ja' | 'nee' | 'onbekend'
  context: number | null; maxOutput: number | null; input: string[]; output: string[]
  categories: Category[]; capabilities: Partial<Record<Capability, Value>>
  price: { input: number | null; output: number | null; cached: number | null; platform: string } | null
  platforms: string[]; sourceName: string; sourceUrl: string
}

/** Alle schrijfwijzen van een aanbieder naar één sleutel. Onbekende namen worden vanzelf een nieuwe aanbieder. */
const PROVIDER_ALIAS: Record<string, string> = {
  'meta-llama': 'meta', facebook: 'meta', llama: 'meta', 'x-ai': 'xai', 'xai-org': 'xai', mistralai: 'mistral', 'deepseek-ai': 'deepseek', qwen: 'alibaba', alibaba: 'alibaba', 'wan-ai': 'alibaba',
  'z-ai': 'zhipu', zai: 'zhipu', zhipuai: 'zhipu', 'zai-org': 'zhipu', thudm: 'zhipu', 'bytedance-seed': 'bytedance', bytedance: 'bytedance', 'moonshotai': 'moonshot',
  'amazon-bedrock': 'amazon', 'ai21labs': 'ai21', coherelabs: 'cohere', cohereforai: 'cohere', 'google-deepmind': 'google',
}
export const providerKey = (raw: string) => PROVIDER_ALIAS[raw.toLowerCase()] ?? raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const DATED = /-(?:20\d{6}|20\d\d-\d\d-\d\d)$/
export const modelSlug = (raw: string) => (raw.split('/').pop() ?? raw).toLowerCase().replace(/:.*$/, '').replace(/[._\s]+/g, '-').replace(/-+/g, '-')

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) && n >= 0 ? n : null
}
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.toLowerCase()) : [])
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})
const date = (v: unknown): string | null => { const s = str(v); return s && /^20\d\d(-\d\d){0,2}$/.test(s) ? s : null }

export function categorize(name: string, description: string, input: string[], output: string[], reasoning: boolean, open: boolean): Category[] {
  const n = name.toLowerCase(), d = description.toLowerCase(), c = new Set<Category>()
  const has = (re: RegExp) => re.test(n)
  const embed = has(/embed|\bbge\b|\be5\b/) || output.includes('embeddings'), rerank = has(/rerank/) || output.includes('rerank')
  if (embed) c.add('embedding')
  if (rerank) c.add('reranking')
  if (output.includes('text') && input.includes('text') && !embed && !rerank && !has(/whisper|transcri|-tts|-asr/)) c.add('llm')
  if (reasoning) c.add('reasoning')
  if (has(/code|coder|codex|devstral|codestral/)) c.add('coding')
  if (input.filter((x) => ['text', 'image', 'video', 'audio'].includes(x)).length > 1 && c.has('llm')) c.add('multimodaal')
  if (input.includes('image') && c.has('llm')) c.add('vision')
  if (output.includes('image')) c.add('image')
  if (output.includes('video')) c.add('video')
  if (output.includes('audio') || output.includes('speech') || input.includes('audio')) c.add('audio')
  if (has(/whisper|transcri|\btts\b|\basr\b|speech/) || output.includes('speech') || output.includes('transcription')) { c.add('stt_tts'); c.add('audio') }
  if (open) c.add('open_weight')
  if (/\bagentic\b|\bagents?\b/.test(`${n} ${d}`)) c.add('agentic')
  if (/\brobot|\bvla\b/.test(`${n} ${d}`)) c.add('robotics')
  if (has(/guard|moderation|safety|\bocr\b|translat|medical|\bmed|math|prover|deep-research/)) c.add('specialized')
  return [...c]
}

function capabilities(input: string[], output: string[], reasoning: boolean | null, tools: boolean | null, context: number | null): Partial<Record<Capability, Value>> {
  const yn = (v: boolean | null): Value => (v === null ? 'onbekend' : v ? 'ondersteund' : 'niet_ondersteund')
  const inp = (x: string) => yn(input.length ? input.includes(x) : null)
  const out = (...x: string[]) => yn(output.length ? x.some((y) => output.includes(y)) : null)
  return {
    redeneren: yn(reasoning), beeld_begrijpen: inp('image'), video_begrijpen: inp('video'), audio_begrijpen: inp('audio'),
    beeld_maken: out('image'), video_maken: out('video'), audio_maken: out('audio', 'speech'),
    documenten: input.some((x) => x === 'pdf' || x === 'file') ? 'ondersteund' : 'onbekend',
    lange_context: yn(context === null ? null : context >= 200_000), tools: yn(tools), function_calling: yn(tools),
    programmeren: 'onbekend', computer_use: 'onbekend', agentic: 'onbekend',
  }
}

/** OpenRouter: brede dekking, prijzen en contextvensters van vrijwel alle aanbieders. */
export function parseOpenRouter(json: unknown, now: Date): CatalogModel[] {
  const rows = obj(json).data
  if (!Array.isArray(rows)) throw new Error('OpenRouter gaf een onverwacht antwoord')
  const out: CatalogModel[] = []
  for (const raw of rows) {
    const m = obj(raw), id = str(m.id), full = str(m.name)
    if (!id || !full || !id.includes('/') || /^(openrouter|~)/.test(id) || /:(?!thinking$)/.test(id)) continue
    const org = id.split('/')[0]!, [orgName, ...rest] = full.split(': ')
    const name = (rest.length ? rest.join(': ') : full).replace(/\s*\(free\)$/i, '')
    const arch = obj(m.architecture), pricing = obj(m.pricing), top = obj(m.top_provider), params = list(m.supported_parameters)
    const input = list(arch.input_modalities), output = list(arch.output_modalities)
    const perM = (v: unknown) => { const n = num(v); return n === null ? null : Math.round(n * 1e6 * 1e6) / 1e6 }
    const textual = output.includes('text')
    const inputUsd = perM(pricing.prompt), outputUsd = perM(pricing.completion)
    // 0 en 0 betekent gratis of een andere eenheid (per beeld, per minuut); dat is geen tokenprijs.
    const priced = textual && inputUsd !== null && outputUsd !== null && (inputUsd > 0 || outputUsd > 0)
    const expires = str(m.expiration_date), hf = str(m.hugging_face_id)
    const reasoning = params.length ? params.includes('reasoning') || params.includes('include_reasoning') : null
    const context = num(m.context_length) || null
    const provider = providerKey(org), description = str(m.description)
    out.push({
      id: `${provider}/${modelSlug(id)}`, provider, providerName: rest.length ? orgName! : org, name, aliases: [id.split('/')[1]!.replace(/:.*/, '')], family: null,
      description: description?.slice(0, 1200) ?? null, releaseDate: null, lastUpdated: null, knowledge: date(m.knowledge_cutoff),
      status: expires && Date.parse(expires) < now.getTime() ? 'uitgefaseerd' : expires ? 'verouderd' : 'actief',
      openness: hf ? 'open' : 'onbekend', api: 'ja', context, maxOutput: num(top.max_completion_tokens) || null, input, output,
      categories: categorize(`${id} ${name}`, description ?? '', input, output, reasoning === true, !!hf),
      capabilities: capabilities(input, output, reasoning, params.length ? params.includes('tools') : null, context),
      price: priced ? { input: inputUsd, output: outputUsd, cached: perM(pricing.input_cache_read), platform: 'OpenRouter' } : null,
      platforms: ['OpenRouter'], sourceName: 'OpenRouter', sourceUrl: `https://openrouter.ai/${id}`,
    })
  }
  return out
}

/** models.dev bevat ook doorverkopers. Alleen de eigen modellen van een aanbieder tellen. */
const FIRST_PARTY: Record<string, RegExp> = {
  openai: /./, anthropic: /./, google: /./, llama: /llama/i, xai: /./, mistral: /./, deepseek: /./, alibaba: /qwen|qwq|qvq|wan/i, moonshotai: /kimi|moonshot/i,
  nvidia: /^nvidia\/|^[^/]*nemotron/i, cohere: /./, zai: /./, zhipuai: /./, 'amazon-bedrock': /^(us\.|eu\.)?amazon\.nova/i, azure: /^phi/i, minimax: /./, inception: /./,
}
/** Ook een maker verkoopt soms modellen van een ander, zoals DeepSeek bij MiniMax of GLM bij Mistral. Die horen bij hun eigen maker. */
const OWNERS: [RegExp, string][] = [[/deepseek/i, 'deepseek'], [/\bglm-?\d/i, 'zhipu'], [/\bkimi\b/i, 'moonshot'], [/\bqw(en|q)/i, 'alibaba'], [/\bllama\b/i, 'meta'], [/\bminimax\b/i, 'minimax'], [/\bclaude\b/i, 'anthropic'], [/\bgpt-?\d/i, 'openai'], [/\bgemini\b/i, 'google'], [/\bgrok\b/i, 'xai']]
const foreign = (provider: string, name: string) => OWNERS.some(([re, owner]) => owner !== provider && re.test(name) && provider !== 'nvidia')
export function parseModelsDev(json: unknown): CatalogModel[] {
  const out: CatalogModel[] = []
  for (const [key, filter] of Object.entries(FIRST_PARTY)) {
    const p = obj(obj(json)[key])
    for (const raw of Object.values(obj(p.models))) {
      const m = obj(raw), id = str(m.id), name = str(m.name)
      if (!id || !name || !filter.test(id)) continue
      const provider = key === 'azure' ? 'microsoft' : providerKey(key)
      if (foreign(provider, name)) continue
      const bare = id.replace(/^((us|eu)\.)?amazon\./, '').replace(/-v\d+(:\d+)?$/, '')
      const mod = obj(m.modalities), limit = obj(m.limit), cost = obj(m.cost), input = list(mod.input), output = list(mod.output)
      const reasoning = typeof m.reasoning === 'boolean' ? m.reasoning : null, tools = typeof m.tool_call === 'boolean' ? m.tool_call : null
      const open = typeof m.open_weights === 'boolean' ? m.open_weights : null, context = num(limit.context) || null
      const inputUsd = num(cost.input), outputUsd = num(cost.output), priced = inputUsd !== null && outputUsd !== null && (inputUsd > 0 || outputUsd > 0)
      const status = str(m.status)
      out.push({
        id: `${provider}/${modelSlug(bare)}`, provider, providerName: key === 'azure' ? 'Microsoft' : str(p.name) ?? key, name: name.replace(/\s*\(latest\)$/i, ''), aliases: [id.split('/').pop()!],
        family: str(m.family), description: null, releaseDate: date(m.release_date), lastUpdated: date(m.last_updated), knowledge: date(m.knowledge),
        status: status === 'deprecated' ? 'verouderd' : 'actief', openness: open === null ? 'onbekend' : open ? 'open' : 'gesloten', api: 'ja',
        context, maxOutput: num(limit.output) || null, input, output,
        categories: categorize(`${id} ${name}`, '', input, output, reasoning === true, open === true),
        capabilities: capabilities(input, output, reasoning, tools, context),
        price: priced ? { input: inputUsd, output: outputUsd, cached: num(cost.cache_read), platform: str(p.name) ?? key } : null,
        platforms: [str(p.name) ?? key], sourceName: 'models.dev', sourceUrl: 'https://models.dev/',
      })
    }
  }
  if (!out.length) throw new Error('models.dev gaf een onverwacht antwoord')
  return out
}

/** Hugging Face: open modellen in categorieën die de API-catalogi missen (beeld, video, spraak, embeddings, robotica). */
export const HF_TASKS: Record<string, { category: Category[]; input: string[]; output: string[] }> = {
  'text-to-image': { category: ['image'], input: ['text'], output: ['image'] },
  'text-to-video': { category: ['video'], input: ['text'], output: ['video'] },
  'image-to-video': { category: ['video'], input: ['image'], output: ['video'] },
  'text-to-speech': { category: ['audio', 'stt_tts'], input: ['text'], output: ['audio'] },
  'automatic-speech-recognition': { category: ['audio', 'stt_tts'], input: ['audio'], output: ['text'] },
  'sentence-similarity': { category: ['embedding'], input: ['text'], output: ['embeddings'] },
  'feature-extraction': { category: ['embedding'], input: ['text'], output: ['embeddings'] },
  'text-ranking': { category: ['reranking'], input: ['text'], output: ['rerank'] },
  robotics: { category: ['robotics'], input: [], output: [] },
}
export function parseHuggingFace(json: unknown, task: string): CatalogModel[] {
  const t = HF_TASKS[task]
  if (!Array.isArray(json) || !t) throw new Error('Hugging Face gaf een onverwacht antwoord')
  return json.flatMap((raw): CatalogModel[] => {
    const m = obj(raw), id = str(m.id) ?? str(m.modelId)
    if (!id?.includes('/') || ((num(m.downloads) ?? 0) < 20_000 && (num(m.likes) ?? 0) < 300)) return []
    const [org, name] = id.split('/') as [string, string], provider = providerKey(org)
    return [{
      id: `${provider}/${modelSlug(id)}`, provider, providerName: org, name: name.replace(/[-_]/g, ' '), aliases: [name], family: null, description: null,
      releaseDate: str(m.createdAt)?.slice(0, 10) ?? null, lastUpdated: str(m.lastModified)?.slice(0, 10) ?? null, knowledge: null, status: 'actief', openness: 'open', api: 'onbekend',
      context: null, maxOutput: null, input: t.input, output: t.output, categories: [...t.category, 'open_weight'], capabilities: capabilities(t.input, t.output, null, null, null),
      price: null, platforms: ['Hugging Face'], sourceName: 'Hugging Face', sourceUrl: `https://huggingface.co/${id}`,
    }]
  })
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

/**
 * Voegt bronnen samen. De eerste bron met een bekende waarde wint, dus geef de betrouwbaarste eerst.
 * Gedateerde versies (gpt-x-2026-01-01) horen bij het basismodel als dat er is, en blijven anders zelfstandig bestaan.
 */
export function mergeCatalog(lists: CatalogModel[][]): CatalogModel[] {
  const all = lists.flat(), ids = new Set(all.map((m) => m.id)), merged = new Map<string, CatalogModel>()
  for (const m of all) {
    const base = m.id.replace(DATED, ''), id = base !== m.id && ids.has(base) ? base : m.id, dated = id !== m.id
    const old = merged.get(id)
    if (!old) { merged.set(id, { ...m, id, name: dated ? m.name.replace(/\s*\(?20\d\d-?\d\d-?\d\d\)?$/, '') : m.name, capabilities: { ...m.capabilities } }); continue }
    for (const [k, v] of Object.entries(m.capabilities) as [Capability, Value][]) if ((old.capabilities[k] ?? 'onbekend') === 'onbekend') old.capabilities[k] = v
    Object.assign(old, {
      aliases: union(old.aliases, m.aliases), platforms: union(old.platforms, m.platforms),
      family: old.family ?? m.family, description: old.description ?? m.description, releaseDate: old.releaseDate ?? (dated ? null : m.releaseDate),
      lastUpdated: old.lastUpdated ?? m.lastUpdated, knowledge: old.knowledge ?? m.knowledge,
      openness: old.openness === 'onbekend' ? m.openness : old.openness, api: old.api === 'onbekend' ? m.api : old.api,
      status: !dated && (m.status === 'verouderd' || m.status === 'uitgefaseerd') && old.status === 'actief' ? m.status : old.status,
      context: old.context ?? m.context, maxOutput: old.maxOutput ?? m.maxOutput,
      input: old.input.length ? old.input : m.input, output: old.output.length ? old.output : m.output,
      price: old.price ?? (dated ? null : m.price),
    })
    old.categories = union(old.categories, m.categories) as Category[]
  }
  return [...merged.values()]
}

export interface Benchmark { modelId: string; name: string; category: 'intelligentie' | 'coding' | 'reasoning' | 'snelheid'; score: number; unit: string | null }

/** Artificial Analysis. Koppelt alleen bij een eenduidige naam, zodat een score nooit bij het verkeerde model belandt. */
export function parseArtificialAnalysis(json: unknown, models: { id: string; aliases: string[] }[]): Benchmark[] {
  const rows = obj(json).data
  if (!Array.isArray(rows)) throw new Error('Artificial Analysis gaf een onverwacht antwoord')
  const index = new Map<string, string>()
  for (const m of models) for (const a of [m.id.split('/')[1]!, ...m.aliases]) index.set(`${m.id.split('/')[0]}/${modelSlug(a)}`, m.id)
  const names: [RegExp, string, Benchmark['category'], number, string | null][] = [
    [/intelligence_index$/, 'Artificial Analysis Intelligence Index', 'intelligentie', 1, null], [/coding_index$/, 'Artificial Analysis Coding Index', 'coding', 1, null],
    [/^gpqa$/, 'GPQA Diamond', 'reasoning', 100, '%'], [/^hle$/, "Humanity's Last Exam", 'reasoning', 100, '%'], [/^livecodebench$/, 'LiveCodeBench', 'coding', 100, '%'],
  ]
  const out: Benchmark[] = []
  for (const raw of rows) {
    const m = obj(raw), slug = str(m.slug), creator = str(obj(m.model_creator).slug) ?? str(obj(m.model_creator).name)
    const modelId = slug && creator ? index.get(`${providerKey(creator)}/${modelSlug(slug)}`) : undefined
    if (!modelId) continue
    for (const [key, value] of Object.entries(obj(m.evaluations))) {
      const hit = names.find(([re]) => re.test(key)), n = num(value)
      if (hit && n !== null) out.push({ modelId, name: hit[1], category: hit[2], score: Math.round(n * hit[3] * 10) / 10, unit: hit[4] })
    }
    const speed = num(m.median_output_tokens_per_second)
    if (speed) out.push({ modelId, name: 'Uitvoersnelheid (mediaan)', category: 'snelheid', score: Math.round(speed), unit: 'tokens/s' })
  }
  return out
}

/** Indeling van de OpenAI Model Radar. Een model kan in meer groepen vallen. */
export const OPENAI_GROUPS = ['GPT-modellen', 'Reasoning-modellen', 'Coding-modellen', 'Realtime-modellen', 'Audio-modellen', 'Image-modellen', 'Video-modellen', 'Embedding-modellen', 'Open-weight modellen', 'Gespecialiseerde API-modellen'] as const
export function openAiGroups(m: { id: string; categories: string[]; openness: string }): (typeof OPENAI_GROUPS)[number][] {
  const s = m.id.split('/')[1] ?? m.id, c = m.categories, g = new Set<(typeof OPENAI_GROUPS)[number]>()
  if (/realtime/.test(s)) g.add('Realtime-modellen')
  if (/audio|whisper|tts|transcribe/.test(s) || c.includes('stt_tts')) g.add('Audio-modellen')
  if (/image|dall-e/.test(s)) g.add('Image-modellen')
  if (/sora/.test(s) || c.includes('video')) g.add('Video-modellen')
  if (/embed/.test(s)) g.add('Embedding-modellen')
  if (/gpt-oss/.test(s) || m.openness === 'open') g.add('Open-weight modellen')
  if (/codex/.test(s)) g.add('Coding-modellen')
  if (/moderation|deep-research|computer-use|search|safeguard|guard/.test(s)) g.add('Gespecialiseerde API-modellen')
  if (/^o\d/.test(s) || (c.includes('reasoning') && !g.size)) g.add('Reasoning-modellen')
  if (/^(gpt-\d|chatgpt)/.test(s) && ![...g].some((x) => /Realtime|Audio|Image/.test(x))) g.add('GPT-modellen')
  if (!g.size) g.add('Gespecialiseerde API-modellen')
  return [...g]
}
