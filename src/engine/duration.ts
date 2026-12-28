import type { Duration, Exercise, ExerciseConfig, Muscle, Profile, Program } from './types.ts'
import { MUSCLES } from './types.ts'

const SEC_PER_REP = 3.5
const SET_SETUP = 10
const TRANSITION = 60

/** Geschatte duur van één oefening in seconden, inclusief rust en wisselen. */
export function exerciseSeconds(exercise: Exercise, config: ExerciseConfig): number {
  const reps = (config.repMin + config.repMax) / 2
  const work = (exercise.metric === 'seconden' ? reps : reps * SEC_PER_REP) * (exercise.perSide ? 2 : 1) + SET_SETUP
  return config.sets * work + (config.sets - 1) * config.restSec + TRANSITION
}

export const workoutMinutes = (items: { exercise: Exercise; config: ExerciseConfig }[]): number =>
  Math.round(items.reduce((sum, i) => sum + exerciseSeconds(i.exercise, i.config), 0) / 60)

export const DURATIONS: Duration[] = [45, 60, 75, 90]

/** Standaardduur: de kortste keuze vanaf een uur waar het schema in past. */
export const defaultDuration = (minutes: number): Duration => DURATIONS.find((d) => d >= 60 && d >= minutes) ?? 90

export type FitSuggestion =
  | { type: 'spiergroep'; muscle: Muscle; to: number; minutes: number }
  | { type: 'alles'; to: number; minutes: number }
  | { type: 'duur'; to: Duration; minutes: number }
  | { type: 'alles-en-duur'; to: number; duration: Duration; minutes: number }

type FitProfile = Pick<Profile, 'perMuscle' | 'maxMinutes'>

export const allMuscles = (n: number): Record<Muscle, number> =>
  Object.fromEntries(MUSCLES.map((m) => [m, n])) as Record<Muscle, number>

/** Benen zijn meer spieren dan de rest en krijgen er standaard meer; billen werken daar al in mee. */
export const defaultCounts = (n: number): Record<Muscle, number> => ({ ...allMuscles(n), benen: n === 1 ? 2 : 4, billen: Math.max(1, n - 1) })
/** Meest aantal oefeningen per spiergroep in één training. */
export const MAX_COUNT = 10

/** Duur van de langste training in een schema. */
export const longestMinutes = (program: Program, minutesOf: (day: Program['days'][number]) => number): number =>
  Math.max(...program.days.map(minutesOf))

/** Eén concrete aanpassing die echt past, of null als alles al past. `measure` geeft de langste training in minuten. */
export function suggestFit(profile: FitProfile, measure: (perMuscle: Record<Muscle, number>) => number): FitSuggestion | null {
  if (measure(profile.perMuscle) <= profile.maxMinutes) return null

  const order: Muscle[] = ['buik', 'biceps', 'triceps', 'schouders', 'billen', 'benen', 'rug', 'borst']
  for (const muscle of order) {
    const now = profile.perMuscle[muscle]
    if (now <= 1) continue
    const minutes = measure({ ...profile.perMuscle, [muscle]: now - 1 })
    if (minutes <= profile.maxMinutes) return { type: 'spiergroep', muscle, to: now - 1, minutes }
  }
  const highest = Math.max(...Object.values(profile.perMuscle))
  for (let n = highest - 1; n >= 1; n--) {
    const minutes = measure(allMuscles(n))
    if (minutes <= profile.maxMinutes) return { type: 'alles', to: n, minutes }
  }
  const current = measure(profile.perMuscle)
  const longer = DURATIONS.find((d) => d > profile.maxMinutes && d >= current)
  if (longer) return { type: 'duur', to: longer, minutes: current }
  for (const duration of DURATIONS.filter((d) => d > profile.maxMinutes)) {
    const minutes = measure(allMuscles(1))
    if (minutes <= duration) return { type: 'alles-en-duur', to: 1, duration, minutes }
  }
  return null
}
