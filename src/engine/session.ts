import type { Session, SessionEntry, SetLog } from './types.ts'

export const WARMUP_REST = 60

const workSets = (sets: SetLog[], uid: string) => sets.filter((s) => s.entryUid === uid && s.kind === 'werk').sort((a, b) => a.doneAt - b.doneAt)

export interface Target { index: number; weight: number | null; reps: number }

/** Wat er klaarstaat voor de volgende set. Een aangepast gewicht geldt meteen voor de rest van de oefening. */
export function currentTarget(entry: SessionEntry, sets: SetLog[]): Target {
  const done = workSets(sets, entry.uid)
  const index = done.length
  return {
    index,
    weight: entry.draft?.weight ?? done.at(-1)?.weight ?? entry.advice.weight,
    reps: entry.draft?.reps ?? entry.advice.reps[index] ?? entry.advice.reps.at(-1) ?? entry.config.repMin,
  }
}

/** Eerstvolgende open oefening na de huidige; daarna eventueel terug naar eerder verschoven oefeningen. */
export function nextOpen(entries: SessionEntry[], afterUid: string | null): string | null {
  const start = entries.findIndex((e) => e.uid === afterUid) + 1
  const rotated = [...entries.slice(start), ...entries.slice(0, start)]
  return rotated.find((e) => e.status === 'open')?.uid ?? null
}

/** Nieuwe sessiestand nadat een set is opgeslagen. `sets` bevat de nieuwe set al. */
export function afterSet(session: Session, set: SetLog, sets: SetLog[], now: number): Session {
  const entry = session.entries.find((e) => e.uid === set.entryUid)
  if (!entry) return session
  const warmup = set.kind === 'opwarm'
  const complete = !warmup && workSets(sets, entry.uid).length >= entry.config.sets
  const entries = session.entries.map((e) =>
    e.uid === entry.uid ? { ...e, draft: warmup ? e.draft : null, status: complete ? ('klaar' as const) : ('open' as const) } : e)
  const currentUid = complete ? nextOpen(entries, entry.uid) : entry.uid
  const rest = warmup ? Math.min(WARMUP_REST, entry.config.restSec) : entry.config.restSec
  return { ...session, entries, currentUid, restEndsAt: currentUid ? now + rest * 1000 : null, restTotal: rest }
}

/** Na verwijderen of een andere hoeveelheid sets: status opnieuw bepalen. */
export function recheckEntry(session: Session, uid: string, sets: SetLog[]): Session {
  const entries = session.entries.map((e) => {
    if (e.uid !== uid) return e
    const done = workSets(sets, uid).length
    return { ...e, status: done >= e.config.sets ? ('klaar' as const) : ('open' as const) }
  })
  const entry = entries.find((e) => e.uid === uid)
  const current = entry?.status === 'open' ? uid : session.currentUid === uid ? nextOpen(entries, uid) : session.currentUid
  return { ...session, entries, currentUid: current }
}

export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta
  if (index < 0 || target < 0 || index >= items.length || target >= items.length) return items
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  return next
}

/** Resterende rust in seconden, altijd berekend uit het eindtijdstip. */
export const restRemaining = (endsAt: number | null, now: number): number =>
  endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000))

/** Hoe de training heette toen hij werd gedaan, ook als het schema daarna is gewijzigd. */
export const dayOfSession = (s: Pick<Session, 'dayKind' | 'dayVariant' | 'dayMuscles'>) => ({ kind: s.dayKind, variant: s.dayVariant, muscles: s.dayMuscles })
