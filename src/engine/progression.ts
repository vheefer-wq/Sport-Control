import { DAY_MS } from './dates.ts'
import { groupOf } from './types.ts'
import type { Advice, Exercise, ExerciseConfig, ExercisePrefs, ExerciseSession, LoadStep, Profile } from './types.ts'
import { nextUp, tenPercentLower } from './weights.ts'

export const PAUSE_DAYS = 14
/** Praktisch onbegrensd. */
export const MAX_REPS = 9999
export const STALL_SESSIONS = 4
/** Een tijdoefening gaat per 5 seconden omhoog. */
export const repStep = (exercise: Exercise): number => (exercise.metric === 'seconden' ? 5 : 1)

export function configFor(exercise: Exercise, profile: Profile, prefs?: ExercisePrefs): ExerciseConfig {
  const goal = profile.goals[groupOf(exercise.primary)]
  const range = exercise.metric === 'herhalingen' ? goal : undefined
  return {
    sets: prefs?.sets ?? goal?.sets ?? profile.sets,
    repMin: prefs?.repMin ?? range?.repMin ?? exercise.repMin,
    repMax: prefs?.repMax ?? range?.repMax ?? exercise.repMax,
    restSec: prefs?.restSec ?? (exercise.type === 'samengesteld' ? profile.restCompound : profile.restIsolation),
  }
}

/** Het gewicht waarmee de meeste werksets zijn gedaan; bij gelijkspel het zwaarste. */
export function workingWeight(session: ExerciseSession): number {
  const count = new Map<number, number>()
  for (const s of session.sets) count.set(s.weight, (count.get(s.weight) ?? 0) + 1)
  let best = 0
  let bestCount = 0
  for (const [weight, n] of count) {
    if (n > bestCount || (n === bestCount && weight > best)) { best = weight; bestCount = n }
  }
  return best
}

export const totalReps = (session: ExerciseSession): number => session.sets.reduce((sum, s) => sum + s.reps, 0)

const reachedTop = (session: ExerciseSession, repMax: number): boolean => {
  const weight = workingWeight(session)
  return session.sets.length >= session.plannedSets && session.sets.every((s) => s.weight >= weight && s.reps >= repMax)
}

const missedBottom = (session: ExerciseSession, repMin: number): boolean =>
  session.sets.filter((s) => s.reps < repMin).length > session.sets.length / 2

const improved = (now: ExerciseSession, before: ExerciseSession): boolean => {
  const a = workingWeight(now)
  const b = workingWeight(before)
  return a > b || (a === b && totalReps(now) > totalReps(before))
}

/** Aantal trainingen op rij zonder verbetering, geteld vanaf de laatste gewichtsverlaging of een eerdere keuze. */
export function sessionsWithoutProgress(history: ExerciseSession[], since = 0): number {
  const usable = history.filter((s) => s.date > since)
  let start = 0
  for (let i = 1; i < usable.length; i++) {
    if (workingWeight(usable[i]!) < workingWeight(usable[i - 1]!)) start = i
  }
  const segment = usable.slice(start)
  let best = segment[0]
  if (!best) return 0
  let count = 0
  for (const session of segment.slice(1)) {
    if (improved(session, best)) { best = session; count = 0 } else count++
  }
  return count
}

/** Vorige herhalingen, aangevuld of ingekort tot het geplande aantal sets. */
function lastReps(last: ExerciseSession, config: ExerciseConfig): number[] {
  const reps = last.sets.map((s) => s.reps)
  return Array.from({ length: config.sets }, (_, i) => reps[i] ?? reps.at(-1) ?? config.repMin)
}

/** Eén stap meer in totaal, bij de zwakste set. */
function oneMore(reps: number[], step: number): number[] {
  const index = reps.indexOf(Math.min(...reps))
  return reps.map((r, i) => (i === index ? r + step : r))
}

const fill = (config: ExerciseConfig, reps: number): number[] => Array.from({ length: config.sets }, () => reps)
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Het advies voor de volgende keer.
 * Voorrang: zelf ingevuld gewicht, eerste keer, lichtere week, lange pauze, omhoog, omlaag, stilstand, gelijk.
 */
export function advise(
  exercise: Exercise, config: ExerciseConfig, step: LoadStep, history: ExerciseSession[], now: number,
  prefs?: Pick<ExercisePrefs, 'stallResetAt' | 'lightUntil' | 'startWeight' | 'startAt'>,
): Advice {
  const all = history.filter((s) => s.sets.length > 0).sort((a, b) => a.date - b.date)
  const real = all.filter((s) => !s.light)
  const last = real.at(-1)
  const lastAny = all.at(-1)
  const inc = repStep(exercise)
  const bodyweight = exercise.weightMode === 'lichaam'

  const middle = Math.round((config.repMin + config.repMax) / 2)

  if (prefs?.startWeight !== undefined && (!lastAny || (prefs.startAt ?? 0) > lastAny.date)) {
    return { kind: 'start', weight: prefs.startWeight, reps: fill(config, middle), reason: { code: 'eigen-gewicht' } }
  }

  if (!last || !lastAny) {
    return bodyweight
      ? { kind: 'start', weight: 0, reps: fill(config, config.repMin), reason: { code: 'eerste-keer-lichaam' } }
      : { kind: 'start', weight: null, reps: fill(config, middle), reason: { code: 'eerste-keer' } }
  }

  const weight = workingWeight(last)
  const reps = lastReps(last, config)
  const inRange = reps.map((r) => clamp(r, config.repMin, config.repMax))
  const lower = tenPercentLower(weight, step)
  const fewer = reps.map((r) => Math.max(inc, Math.floor((r * 0.9) / inc) * inc))

  const days = Math.floor((now - lastAny.date) / DAY_MS)
  if (days >= PAUSE_DAYS) {
    return lower !== null
      ? { kind: 'pauze', weight: lower, reps: inRange, reason: { code: 'pauze', days, to: lower } }
      : { kind: 'pauze', weight, reps: fewer, reason: { code: 'pauze-herhalingen', days } }
  }

  if (prefs?.lightUntil !== undefined && now < prefs.lightUntil) {
    return lower !== null
      ? { kind: 'licht', weight: lower, reps: inRange, reason: { code: 'licht', to: lower } }
      : { kind: 'licht', weight, reps: fewer, reason: { code: 'licht', to: weight } }
  }

  if (reachedTop(last, config.repMax)) {
    // Zonder gewicht zit de progressie in herhalingen; extra gewicht blijft de keuze van de gebruiker.
    if (bodyweight && weight === 0) {
      return { kind: 'omhoog', weight, reps: reps.map((r) => r + inc), reason: { code: 'omhoog-herhalingen', sets: last.sets.length, reps: Math.min(...last.sets.map((s) => s.reps)) } }
    }
    const up = nextUp(weight, step)
    if (up === null) return { kind: 'omhoog', weight, reps: reps.map((r) => r + inc), reason: { code: 'maximum' } }
    return { kind: 'omhoog', weight: up, reps: fill(config, config.repMin), reason: { code: 'omhoog', sets: last.sets.length, reps: config.repMax, from: weight, to: up } }
  }

  // Bij één vast aantal herhalingen is 1 of 2 minder nog geen gemiste set.
  const bottom = config.repMin === config.repMax ? Math.max(1, config.repMin - 2 * inc) : config.repMin
  const previous = real.at(-2)
  if (previous && missedBottom(last, bottom) && missedBottom(previous, bottom)) {
    return lower !== null
      ? { kind: 'omlaag', weight: lower, reps: fill(config, config.repMin), reason: { code: 'omlaag', repMin: bottom, to: lower } }
      : { kind: 'omlaag', weight, reps: fewer, reason: { code: 'omlaag-minimum', repMin: bottom } }
  }

  const target = oneMore(reps, inc)
  const stalled = sessionsWithoutProgress(real, prefs?.stallResetAt)
  if (stalled >= STALL_SESSIONS) {
    return { kind: 'stilstand', weight, reps: target, reason: { code: 'stilstand', sessions: stalled } }
  }
  return {
    kind: 'gelijk', weight, reps: target,
    reason: { code: 'gelijk', total: totalReps(last), target: target.reduce((a, b) => a + b, 0) },
  }
}
