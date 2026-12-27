import { addDays, DAY_MS, toISO, weekStart } from './dates.ts'
import { totalReps, workingWeight } from './progression.ts'
import type { Exercise, ExerciseSession, ISODate, Muscle, Program, Session, SetLog } from './types.ts'
import { groupOf, MUSCLES } from './types.ts'
import { estimate1RM, volumeOf } from './weights.ts'

type Find = (id: string) => Exercise

/** Werksets per training, oudste eerst. Opwarmsets tellen nergens in mee. */
export function toExerciseSessions(sets: SetLog[], sessions: Session[]): ExerciseSession[] {
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const grouped = new Map<string, ExerciseSession>()
  for (const set of [...sets].sort((a, b) => a.doneAt - b.doneAt)) {
    if (set.kind !== 'werk') continue
    const session = byId.get(set.sessionId)
    const entry = session?.entries.find((e) => e.uid === set.entryUid)
    let group = grouped.get(set.sessionId)
    if (!group) {
      group = { sessionId: set.sessionId, date: session?.startedAt ?? set.doneAt, plannedSets: entry?.config.sets ?? 1, light: entry?.light ?? false, sets: [] }
      grouped.set(set.sessionId, group)
    }
    group.sets.push({ weight: set.weight, reps: set.reps })
  }
  return [...grouped.values()].sort((a, b) => a.date - b.date)
}

export type RecordKind = 'gewicht' | '1rm' | 'herhalingen'
export interface Records { weight: number | null; e1rm: number | null; reps: number | null }

export function recordsOf(exercise: Exercise, sets: Pick<SetLog, 'kind' | 'weight' | 'reps'>[]): Records {
  const work = sets.filter((s) => s.kind === 'werk')
  if (work.length === 0) return { weight: null, e1rm: null, reps: null }
  const maxWeight = Math.max(...work.map((s) => s.weight))
  const e1rms = work.map((s) => estimate1RM(exercise, s.weight, s.reps)).filter((v) => v !== null)
  return {
    weight: maxWeight > 0 ? maxWeight : null,
    e1rm: e1rms.length > 0 ? Math.max(...e1rms) : null,
    reps: Math.max(...work.map((s) => s.reps)),
  }
}

/** Welk record breekt deze set? Zonder eerdere trainingen is er nog geen ijkpunt. */
export function newRecord(exercise: Exercise, before: Pick<SetLog, 'kind' | 'weight' | 'reps'>[], set: Pick<SetLog, 'kind' | 'weight' | 'reps'>): RecordKind | null {
  if (set.kind !== 'werk') return null
  const old = recordsOf(exercise, before)
  if (old.reps === null) return null
  if (set.weight > (old.weight ?? 0)) return 'gewicht'
  const e1rm = estimate1RM(exercise, set.weight, set.reps)
  if (e1rm !== null) return old.e1rm !== null && e1rm > old.e1rm + 0.001 ? '1rm' : null
  // Lichaamsgewicht, banden en tijd: meer herhalingen bij minstens hetzelfde gewicht.
  if (exercise.weightMode === 'lichaam' || exercise.weightMode === 'band' || exercise.metric === 'seconden') {
    const same = before.filter((s) => s.kind === 'werk' && s.weight >= set.weight)
    return same.length > 0 && set.reps > Math.max(...same.map((s) => s.reps)) ? 'herhalingen' : null
  }
  return null
}

export function sessionVolume(sets: SetLog[], find: Find): number {
  return sets.filter((s) => s.kind === 'werk').reduce((sum, s) => sum + volumeOf(find(s.exerciseId), s.weight, s.reps), 0)
}

const emptyMuscles = (): Record<Muscle, number> => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>

/** Primair telt 1 per set, secundair een half. Een spiergroep telt per set hooguit één keer. */
export function setsPerMuscle(items: { exercise: Exercise; sets: number }[]): Record<Muscle, number> {
  const total = emptyMuscles()
  for (const { exercise, sets } of items) {
    const main = groupOf(exercise.primary)
    total[main] += sets
    for (const m of new Set(exercise.secondary.map(groupOf))) if (m !== main) total[m] += sets / 2
  }
  return total
}

/** Gemiddeld aantal sets per week volgens het schema. */
export function plannedWeeklySets(program: Pick<Program, 'days'>, daysPerWeek: number, find: Find, setsFor: (id: string) => number): Record<Muscle, number> {
  const cycle = setsPerMuscle(program.days.flatMap((d) => d.exercises.map((p) => ({ exercise: find(p.exerciseId), sets: setsFor(p.exerciseId) }))))
  const factor = daysPerWeek / program.days.length
  for (const m of MUSCLES) cycle[m] = Math.round(cycle[m] * factor * 2) / 2
  return cycle
}

export const VOLUME_TARGET = { min: 10, max: 20 } as const
/** Alleen ver buiten bereik is een waarschuwing waard. */
export function volumeStatus(sets: number): 'veel-te-laag' | 'laag' | 'goed' | 'hoog' | 'veel-te-hoog' {
  if (sets < 5) return 'veel-te-laag'
  if (sets < VOLUME_TARGET.min) return 'laag'
  if (sets <= VOLUME_TARGET.max) return 'goed'
  return sets > 28 ? 'veel-te-hoog' : 'hoog'
}

export interface Point { date: number; weight: number; e1rm: number | null; reps: number }

export function progressSeries(exercise: Exercise, history: ExerciseSession[]): Point[] {
  return history.map((h) => {
    const e1rms = h.sets.map((s) => estimate1RM(exercise, s.weight, s.reps)).filter((v) => v !== null)
    return { date: h.date, weight: workingWeight(h), e1rm: e1rms.length > 0 ? Math.max(...e1rms) : null, reps: totalReps(h) }
  })
}

export interface Growth {
  /** Zonder gewicht telt het beste aantal herhalingen of seconden. */
  unit: 'gewicht' | 'aantal'
  from: number
  to: number
  delta: number
  percent: number | null
  values: number[]
  times: number
}

/** Groei tussen de eerste en laatste training. Een lichtere week telt niet mee. */
export function growthOf(exercise: Exercise, history: ExerciseSession[]): Growth | null {
  const real = history.filter((h) => !h.light)
  if (real.length === 0) return null
  const bare = exercise.weightMode === 'lichaam' && real.every((h) => workingWeight(h) === 0)
  const values = real.map((h) => (bare ? Math.max(...h.sets.map((s) => s.reps)) : workingWeight(h)))
  const from = values[0]!
  const to = values.at(-1)!
  return {
    unit: bare ? 'aantal' : 'gewicht', from, to, delta: Math.round((to - from) * 100) / 100,
    percent: from > 0 && exercise.weightMode !== 'band' ? Math.round(((to - from) / from) * 100) : null, values, times: real.length,
  }
}

export type Insight =
  | { type: 'gewicht'; exerciseId: string; delta: number; weeks: number }
  | { type: 'herhalingen'; exerciseId: string; delta: number; weeks: number }
  | { type: 'gelijk'; exerciseId: string; weight: number; weeks: number }
  | { type: 'te-weinig'; sessions: number }

const MIN_POINTS = 3
const MIN_SPAN = 14 * DAY_MS

/** Het sterkste echte resultaat in deze periode. Verzint niets: zonder genoeg metingen komt er geen conclusie. */
export function mainInsight(histories: { exercise: Exercise; history: ExerciseSession[] }[], sessionCount: number): Insight {
  const weightGains: { id: string; delta: number; relative: number; weeks: number; compound: boolean }[] = []
  const repGains: typeof weightGains = []
  let steady: Insight | null = null
  let steadyCount = 0

  for (const { exercise, history } of histories) {
    const real = history.filter((h) => !h.light)
    const first = real[0]
    const last = real.at(-1)
    if (!first || !last || real.length < MIN_POINTS || last.date - first.date < MIN_SPAN) continue
    const weeks = Math.max(1, Math.round((last.date - first.date) / (7 * DAY_MS)))
    const compound = exercise.type === 'samengesteld'
    const from = workingWeight(first)
    const to = workingWeight(last)
    if (exercise.weightMode !== 'band' && to > from) {
      weightGains.push({ id: exercise.id, delta: to - from, relative: from > 0 ? (to - from) / from : 0.01, weeks, compound })
    } else if (to === from) {
      const a = totalReps(first) / first.sets.length
      const b = totalReps(last) / last.sets.length
      const delta = Math.round(b - a)
      if (delta >= 1) repGains.push({ id: exercise.id, delta, relative: delta / a, weeks, compound })
      else if (real.length > steadyCount && exercise.weightMode !== 'band') {
        steadyCount = real.length
        steady = { type: 'gelijk', exerciseId: exercise.id, weight: to, weeks }
      }
    }
  }
  /** Grote samengestelde oefeningen zeggen het meest, dus die gaan voor. */
  const top = (list: typeof weightGains) => list.sort((a, b) => Number(b.compound) - Number(a.compound) || b.relative - a.relative)[0]
  const weight = top(weightGains)
  if (weight) return { type: 'gewicht', exerciseId: weight.id, delta: Math.round(weight.delta * 100) / 100, weeks: weight.weeks }
  const reps = top(repGains)
  if (reps) return { type: 'herhalingen', exerciseId: reps.id, delta: reps.delta, weeks: reps.weeks }
  return steady ?? { type: 'te-weinig', sessions: sessionCount }
}

export function trainingsPerWeek(sessions: Pick<Session, 'startedAt' | 'finishedAt'>[], from: ISODate, today: ISODate): { week: ISODate; count: number }[] {
  const counts = new Map<ISODate, number>()
  for (let w = weekStart(from); w <= today; w = addDays(w, 7)) counts.set(w, 0)
  for (const s of sessions) {
    if (s.finishedAt === null) continue
    const w = weekStart(toISO(s.startedAt))
    if (counts.has(w)) counts.set(w, counts.get(w)! + 1)
  }
  return [...counts].map(([week, count]) => ({ week, count }))
}
