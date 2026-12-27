import { defaultCounts, defaultDuration } from '../engine/duration.ts'
import { generateProgram, proposeDayMuscles } from '../engine/generator.ts'
import { toISO } from '../engine/dates.ts'
import type { ExercisePrefs, Muscle, Profile, Program } from '../engine/types.ts'
import { dayMinutes } from './actions.ts'
import { DEFAULT_STEPS, PRESETS } from './equipment.ts'
import { EXERCISES } from './exercises.ts'

export const defaultCount = (days: number): number => (days <= 3 ? 1 : 2)

/** Hoe minder spiergroepen op een dag, hoe meer oefeningen per spiergroep. */
function countFor({ trainingDays, dayMuscles }: Profile): number {
  if (!dayMuscles) return defaultCount(trainingDays.length)
  const most = Math.max(0, ...trainingDays.map((d) => dayMuscles[d]?.length ?? 0))
  return most >= 5 ? 1 : most >= 3 ? 2 : 3
}

/** Voorstel voor de spiergroepen op de huidige sportdagen; eerdere keuzes blijven staan. */
export function syncDayMuscles(profile: Profile): Profile {
  const proposal = proposeDayMuscles(profile.trainingDays)
  return { ...profile, dayMuscles: Object.fromEntries(profile.trainingDays.map((d) => [d, profile.dayMuscles?.[d] ?? proposal[d]])) }
}

/** Elke sportdag heeft minstens één spiergroep. */
export const daysComplete = (p: Profile): boolean => p.trainingDays.length > 0 && (!p.dayMuscles || p.trainingDays.every((d) => (p.dayMuscles?.[d]?.length ?? 0) > 0))

/** Schema zoals het met deze keuzes zou worden, zonder iets op te slaan. */
export const previewProgram = (profile: Profile, prefs: ExercisePrefs[] = [], previous: Program | null = null): Program =>
  generateProgram({ library: EXERCISES, profile, prefs, previous, block: previous?.block ?? 0, blockStart: toISO(Date.now()) })

/** Een nieuw plan gaat voor eerdere afwijkingen in sets en herhalingen per oefening. */
export const withoutOwnCounts = (prefs: ExercisePrefs[]): ExercisePrefs[] =>
  prefs.map(({ sets: _sets, repMin: _min, repMax: _max, ...rest }) => rest)

export function measureLongest(profile: Profile, prefs: ExercisePrefs[], perMuscle: Record<Muscle, number> = profile.perMuscle): number {
  const next = { ...profile, perMuscle }
  return Math.max(...previewProgram(next, prefs).days.map((d) => dayMinutes(d, next, prefs)))
}

export function defaultProfile(): Profile {
  return {
    id: 'profiel', createdAt: Date.now(), trainingDays: [0, 2, 4], experience: 'beginner', equipment: PRESETS.sportschool, perMuscle: defaultCounts(1), dayMuscles: null, goals: {},
    maxMinutes: 60, loadSteps: DEFAULT_STEPS, sets: 3, restCompound: 150, restIsolation: 75, sound: true, vibration: true, keepAwake: true,
  }
}

/** Vult keuzes in die de gebruiker nog niet zelf heeft gemaakt. */
export function withDefaults(profile: Profile, touched: { counts: boolean; duration: boolean }): Profile {
  if (profile.trainingDays.length === 0) return profile
  const next = touched.counts ? profile : { ...profile, perMuscle: defaultCounts(countFor(profile)) }
  return touched.duration ? next : { ...next, maxMinutes: defaultDuration(measureLongest(next, [])) }
}
