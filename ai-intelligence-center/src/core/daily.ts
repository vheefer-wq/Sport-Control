import { hash } from './learning'
import { dayNumber } from './time'

export interface OpportunityRef { id: string; focus: string[]; origin: string; day: string }
/** Nieuwe kansen uit het nieuws gaan voor. Anders roulerend uit de focusgebieden, elke vierde dag bewust daarbuiten. */
export function pickOpportunity(all: OpportunityRef[], focus: string[], day: string): string | null {
  const fresh = all.find((o) => o.origin === 'ai' && o.day === day)
  if (fresh) return fresh.id
  const n = dayNumber(day), inside = all.filter((o) => o.focus.some((f) => focus.includes(f))), outside = all.filter((o) => !inside.includes(o))
  const list = (n % 4 === 3 && outside.length ? outside : inside.length ? inside : all).sort((a, b) => a.id.localeCompare(b.id))
  return list.length ? list[n % list.length]!.id : null
}

export interface FactModel { id: string; name: string; context: number | null; priceIn: number | null; priceOut: number | null; sourceUrl: string; sourceName: string }
export interface FactQuestion { id: string; topic: string; level: number; question: string; options: string[]; correct: number; explanation: string; extra: string; example: string; sourceTitle: string; sourceUrl: string }

const nl = (n: number) => new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 3 }).format(n)

/** Vergelijkingsvraag uit de eigen catalogus. Alleen feiten die daar staan, dus ook zonder AI betrouwbaar. */
export function factQuestion(models: FactModel[], day: string): FactQuestion | null {
  const price = dayNumber(day) % 2 === 0
  const value = (m: FactModel) => (price ? (m.priceIn === null || m.priceOut === null ? null : m.priceOut) : m.context)
  const pool = models.filter((m) => value(m) !== null).sort((a, b) => hash(a.id + day) - hash(b.id + day)), chosen: FactModel[] = []
  // De waarden moeten duidelijk verschillen, anders is het een gokvraag.
  for (const m of pool) if (chosen.length < 3 && chosen.every((c) => { const a = value(c)!, b = value(m)!; return Math.max(a, b) >= 1.5 * Math.max(1e-9, Math.min(a, b)) })) chosen.push(m)
  if (chosen.length < 3) return null
  const best = chosen.reduce((a, b) => (price ? value(b)! < value(a)! : value(b)! > value(a)!) ? b : a)
  const show = (m: FactModel) => `${m.name}: ${price ? `$${nl(m.priceOut!)} per miljoen uitvoertokens` : `${nl(m.context!)} tokens`}`
  return {
    id: `catalogus-${day}`, topic: price ? 'architectuur' : 'context', level: 2,
    question: price ? 'Welk van deze modellen heeft volgens de catalogus de laagste prijs voor uitvoertokens?' : 'Welk van deze modellen heeft volgens de catalogus het grootste contextvenster?',
    options: chosen.map((m) => m.name), correct: chosen.indexOf(best), explanation: `Stand op ${day}. ${chosen.map(show).join('. ')}.`,
    extra: price ? 'De uitvoerprijs telt zwaar bij lange antwoorden. Kijk bij lange documenten juist naar de invoerprijs.' : 'Een groter venster is pas nuttig als het model de informatie ook goed terugvindt.',
    example: price ? 'Reken bij een keuze altijd met je eigen verhouding tussen invoer en uitvoer.' : 'Een contract van 200 pagina’s is al snel meer dan 100.000 tokens.', sourceTitle: best.sourceName, sourceUrl: best.sourceUrl,
  }
}

/** Groei van een onderwerp: deze week tegenover het weekgemiddelde van de drie weken ervoor, gecorrigeerd voor hoeveel er verzameld is. */
export function momentum(week: number, before: number, weekTotal: number, beforeTotal: number): { change: number | null; label: 'nieuw' | 'stijgt' | 'stabiel' | 'daalt' | 'te weinig gegevens' } {
  if (week < 3 || beforeTotal < 20) return { change: null, label: 'te weinig gegevens' }
  if (!before) return { change: null, label: 'nieuw' }
  const change = (week / weekTotal) / (before / beforeTotal) - 1
  return { change, label: change > 0.2 ? 'stijgt' : change < -0.2 ? 'daalt' : 'stabiel' }
}
