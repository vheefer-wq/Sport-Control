/** Herkent dubbele berichten over dezelfde gebeurtenis, zonder AI en dus altijd hetzelfde. */
const STOP = new Set(('a an the of for to in on and or with by from at is are be as its it this that new now how why what we our you your ' +
  'introducing announcing announces launches launch release releases released unveils says will can has have more than into about after over ' +
  'ai model models update updates available blog news company today').split(' '))

const FAMILY = 'gpt|claude|gemini|llama|grok|qwen|kimi|phi|nemotron|command|jamba|glm|nova|deepseek|mistral|magistral|devstral|codestral|sora|veo|imagen|gemma|opus|sonnet|haiku'
const JOIN = 'in|for|on|with|and|to|at|of|the|is|by|from|now|as|has|can|over|after|or|via|gets|adds|brings|plus|vs|versus|beats|helps|tops|into'
/** Familienaam met een versienummer, eventueel met één naam ertussen ("GPT-Live-1.2"). Jaartallen tellen niet: "Claude in 2026" is geen versie. */
const ENTITY = new RegExp(`\\b(?:(?:${FAMILY})(?:[\\s-]?|[\\s-](?!(?:${JOIN})\\b)[a-z]+[\\s-])v?|o)\\d{1,2}(?:\\.\\d+)*(?!\\w|[.,]\\d)`, 'gi')

const ENTITY_START = new RegExp(`^(?:${ENTITY.source})`, 'i')

export const normalizeTitle = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, '')

export function tokens(title: string): Set<string> {
  return new Set(normalizeTitle(title).split(/[^a-z0-9.]+/).map((t) => t.replace(/^\.+|\.+$/g, '')).filter((t) => t.length > 1 && !STOP.has(t)))
}

/** Modelnamen met versie, zoals "gpt-6" of "sonnet-5.6". */
export const entities = (title: string): Set<string> =>
  new Set((normalizeTitle(title).match(ENTITY) ?? []).map((m) => m.replace(/\s+/g, '-')))

export function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b)
  if (!x.size || !y.size) return 0
  const shared = [...x].filter((t) => y.has(t)).length
  return shared / (x.size + y.size - shared)
}

const overlap = (a: Set<string>, b: Set<string>) => [...a].some((e) => b.has(e))

const RELEASE = /\b(introduc\w*|announc\w*|launch\w*|releas\w*|unveil\w*|debuts?|meet|available|arrives?|is here)\b/i
const VARIANT = /\b(mini|nano|pro|ultra|turbo|flash|lite|codex|image|realtime|audio|max|plus|system card)\b/g
/** Ook het woord direct achter de versie telt, want "Gemini 4 Live" en "Gemini 4 Neon" zijn verschillende modellen. */
const variantSet = (t: string) => {
  const n = normalizeTitle(t), after = [...n.matchAll(ENTITY)].flatMap((m) => /^[\s-]([a-z]+)\b/.exec(n.slice(m.index + m[0].length))?.[1] ?? []).filter((w) => !STOP.has(w) && !new RegExp(`^(?:${JOIN})$`).test(w))
  return new Set([...(n.match(VARIANT) ?? []), ...after])
}
const variants = (t: string) => [...variantSet(t)].sort().join()

/** Zelfde gebeurtenis: bijna dezelfde titel, of hetzelfde model met genoeg gedeelde woorden. Andere versies zijn nooit hetzelfde. */
export function sameEvent(a: string, b: string): boolean {
  const ea = entities(a), eb = entities(b)
  if (ea.size && eb.size && !overlap(ea, eb)) return false
  // Twee aankondigingen van precies dezelfde versie, hoe verschillend de rest van de titel ook is.
  if (ea.size && overlap(ea, eb) && RELEASE.test(a) && RELEASE.test(b)) return variants(a) === variants(b)
  const s = similarity(a, b)
  const shared = [...tokens(a)].filter((t) => tokens(b).has(t)).length
  if (s >= 0.55 && shared >= 3) return true
  if (s === 1) return true
  // De modelnaam zelf is niet genoeg: er moet ook iets van de gebeurtenis overeenkomen.
  const names = new Set([...FAMILY.split('|'), ...[...ea, ...variantSet(a)].flatMap((e) => e.split('-'))]), rest = [...tokens(a)].filter((t) => tokens(b).has(t) && !names.has(t)).length
  return ea.size > 0 && overlap(ea, eb) && s >= 0.3 && rest >= 1
}

/** Vervolg: later nieuws over hetzelfde model, maar een andere gebeurtenis. */
export const isFollowUp = (earlier: string, later: string) => overlap(entities(earlier), entities(later)) && !sameEvent(earlier, later)

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Zoekt een term als los woord. Spatie en koppelteken zijn gelijk, "gpt-5" vindt niet "gpt-5.5", en "gpt-*" vindt elke versie. */
const cache = new Map<string, RegExp>()
export function mentions(text: string, term: string): boolean {
  let re = cache.get(term)
  if (!re) cache.set(term, re = pattern(term))
  return re.test(text)
}
function pattern(term: string): RegExp {
  const body = escape(term.toLowerCase().trim()).replace(/(?:-|\s)+/g, '[\\s-]?').replace(/\\\*/g, '[a-z0-9][a-z0-9.]*')
  return body.length > 1 ? new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9]|[.-]\\d)`, 'i') : /(?!)/
}

export const matchTopics = <T extends { slug: string; keywords: string[] }>(text: string, topics: T[]): T[] =>
  topics.filter((t) => t.keywords.some((k) => mentions(text, k)))

/** Inschatting zolang er nog geen AI-beoordeling is. */
export function ruleImpact(title: string, official: boolean): { impact: 'hoog' | 'gemiddeld' | 'laag'; reason: string } {
  const release = /\b(introduc|announc|launch|releas|unveil|meet|available)/i.test(title)
  const named = entities(title), rest = [...tokens(title)].filter((t) => ![...named].some((e) => e.split('-').includes(t)) && !variantSet(title).has(t))
  if (official && named.size && rest.length <= 2 && ENTITY_START.test(normalizeTitle(title))) return { impact: 'hoog', reason: 'Officieel bericht over een nieuw model' }
  if (official && entities(title).size && release) return { impact: 'hoog', reason: 'Officiële aankondiging van een model' }
  if (entities(title).size || (official && release)) return { impact: 'gemiddeld', reason: entities(title).size ? 'Gaat over een specifiek model' : 'Officiële aankondiging' }
  return { impact: 'laag', reason: 'Geen nieuw model of officiële release herkend' }
}
