import 'server-only'
import { momentum } from '@/core/daily'
import type { Scored } from './queries'

const DAY = 86_400_000
/** Aandacht per onderwerp, aanbieder en model: deze week tegenover de drie weken ervoor. */
export function trends(events: Scored[], now = Date.now()) {
  const at = (e: Scored) => (e.published_at ?? e.first_seen_at).getTime(), all = events.filter((e) => !e.baseline)
  const week = all.filter((e) => at(e) > now - 7 * DAY), before = all.filter((e) => at(e) <= now - 7 * DAY && at(e) > now - 28 * DAY)
  const count = (get: (e: Scored) => { id: string; name: string }[]) => {
    const m = new Map<string, { id: string; name: string; week: number; before: number }>()
    for (const [list, key] of [[week, 'week'], [before, 'before']] as const) for (const e of list) for (const x of get(e)) { const r = m.get(x.id) ?? { ...x, week: 0, before: 0 }; r[key]++; m.set(x.id, r) }
    return [...m.values()].map((r) => ({ ...r, ...momentum(r.week, r.before, week.length, before.length) })).filter((r) => r.week).sort((a, b) => b.week - a.week)
  }
  return { total: week.length, before: before.length, topics: count((e) => e.topics.map((t) => ({ id: t.slug, name: t.name }))), providers: count((e) => e.provider_id ? [{ id: e.provider_id, name: e.provider_name! }] : []), models: count((e) => e.models) }
}
