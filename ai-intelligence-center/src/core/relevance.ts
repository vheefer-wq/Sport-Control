/** Bepaalt wat iemand ziet en hoe relevant het is. Puur: alles komt als argument binnen. */
export interface EventSignals {
  topics: { slug: string; scope: 'specifiek' | 'algemeen' }[]
  models: string[]
  providerId: string | null
  sources: string[]
  sourceKind: string
  impact: 'hoog' | 'gemiddeld' | 'laag'
}
export interface Preferences {
  /** Alleen afwijkingen; wat hier niet in staat, staat aan. */
  topics: Record<string, boolean>
  providers: Record<string, boolean>
  sources: Record<string, boolean>
  models: Record<string, { follow: 'volgen' | 'niet_volgen' | null; favorite: boolean }>
  focusTopics: string[]
}

const on = (prefs: Record<string, boolean>, key: string) => prefs[key] !== false

/**
 * Specifieke onderwerpen (GPT, Claude, ChatGPT Voice) gaan voor algemene (coding, onderzoek): wie GPT uitzet, krijgt
 * GPT-nieuws niet alsnog via "Nieuwe modellen". Binnen dezelfde soort is één onderwerp dat aanstaat genoeg, zodat het
 * uitzetten van Voice niets verbergt dat ook over GPT-modellen gaat.
 */
export function isVisible(e: EventSignals, p: Preferences): boolean {
  if (e.sources.length && e.sources.every((s) => !on(p.sources, s))) return false
  if (e.providerId && !on(p.providers, e.providerId)) return false
  if (e.models.length && e.models.every((m) => p.models[m]?.follow === 'niet_volgen')) return false
  // 'ChatGPT algemeen' is de restgroep: gaat een bericht over Voice, dan beslist Voice.
  const all = e.topics.filter((t) => t.scope === 'specifiek'), narrow = all.filter((t) => t.slug !== 'chatgpt-algemeen'), specific = narrow.length ? narrow : all
  const deciding = specific.length ? specific : e.topics
  return !deciding.length || deciding.some((t) => on(p.topics, t.slug))
}

/** 0 tot 100, met de redenen erbij zodat de score uit te leggen is. */
export function relevance(e: EventSignals, p: Preferences): { score: number; reasons: string[] } {
  let score = 20
  const reasons: string[] = []
  const add = (points: number, reason: string) => { score += points; reasons.push(reason) }
  if (e.impact === 'hoog') add(25, 'Hoge impact')
  else if (e.impact === 'gemiddeld') add(12, 'Gemiddelde impact')
  if (e.sourceKind === 'officieel') add(12, 'Officiële bron')
  if (e.sources.length > 1) add(Math.min(10, (e.sources.length - 1) * 4), `${e.sources.length} bronnen`)
  if (e.models.some((m) => p.models[m]?.favorite)) add(20, 'Favoriet model')
  else if (e.models.some((m) => p.models[m]?.follow === 'volgen')) add(14, 'Gevolgd model')
  const focus = e.topics.filter((t) => p.focusTopics.includes(t.slug)).length
  if (focus) add(Math.min(24, focus * 12), 'Jouw focusgebied')
  return { score: Math.min(100, score), reasons }
}

/** Volgorde in de briefing: relevantie, maar ouder nieuws zakt; groot nieuws zakt half zo snel. Gelezen berichten en kleine onderzoekspapers maken plaats voor ander nieuws. */
export const urgency = (score: number, ageDays: number, o: { read?: boolean; major?: boolean; minorPaper?: boolean } = {}) => score - Math.max(0, ageDays) * (o.major ? 0.75 : 1.5) - (o.read ? 40 : 0) - (o.minorPaper ? 25 : 0)

/** Bovenaan hooguit één bericht per aanbieder, zodat één blik verschillende onderwerpen toont. De rest volgt in de oude volgorde. */
export function varied<T>(items: T[], key: (i: T) => string | null, top: number): T[] {
  const seen = new Set<string>(), first = items.filter((i) => { const k = key(i); if (k === null) return true; if (seen.has(k)) return false; seen.add(k); return true }).slice(0, top)
  return [...first, ...items.filter((i) => !first.includes(i))]
}

/** Kiest de briefing: hoogste score eerst, hooguit twee van dezelfde aanbieder zolang er genoeg ander nieuws is. */
export function pickBriefing<T extends { score: number; providerId: string | null; publishedAt: number }>(items: T[], max: number): T[] {
  const sorted = [...items].sort((a, b) => b.score - a.score || b.publishedAt - a.publishedAt)
  const picked: T[] = []
  const count = new Map<string, number>()
  for (const i of sorted) {
    if (picked.length >= max) break
    const n = i.providerId ? (count.get(i.providerId) ?? 0) : 0
    if (n >= 2) continue
    if (i.providerId) count.set(i.providerId, n + 1)
    picked.push(i)
  }
  for (const i of sorted) if (picked.length < max && !picked.includes(i)) picked.push(i)
  return picked.sort((a, b) => b.score - a.score || b.publishedAt - a.publishedAt)
}
