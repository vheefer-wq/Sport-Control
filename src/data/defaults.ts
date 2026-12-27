import { allMuscles, defaultDuration } from '../engine/duration.ts'
import { generateProgram } from '../engine/generator.ts'
import { toISO } from '../engine/dates.ts'
import type { ExercisePrefs, Muscle, Profile, Program } from '../engine/types.ts'
import { dayMinutes } from './actions.ts'
import { DEFAULT_STEPS, PRESETS } from './equipment.ts'
import { EXERCISES } from './exercises.ts'

export const defaultCount = (days: number): number => (days <= 3 ? 1 : 2)

/** Schema zoals het met deze keuzes zou worden, zonder iets op te slaan. */
export const previewProgram = (profile: Profile, prefs: ExercisePrefs[] = []): Program =>
  generateProgram({ library: EXERCISES, profile, prefs, blockStart: toISO(Date.now()) })

export function measureLongest(profile: Profile, prefs: ExercisePrefs[], perMuscle: Record<Muscle, number> = profile.perMuscle): number {
  const next = { ...profile, perMuscle }
  return Math.max(...previewProgram(next, prefs).days.map((d) => dayMinutes(d, next, prefs)))
}

export function defaultProfile(): Profile {
  return {
    id: 'profiel', createdAt: Date.now(), trainingDays: [0, 2, 4], experience: 'beginner', equipment: PRESETS.sportschool, perMuscle: allMuscles(1),
    maxMinutes: 60, loadSteps: DEFAULT_STEPS, sets: 3, restCompound: 150, restIsolation: 75, sound: true, vibration: true, keepAwake: true,
  }
}

/** Vult keuzes in die de gebruiker nog niet zelf heeft gemaakt. */
export function withDefaults(profile: Profile, touched: { counts: boolean; duration: boolean }): Profile {
  const next = touched.counts ? profile : { ...profile, perMuscle: allMuscles(defaultCount(profile.trainingDays.length)) }
  return touched.duration ? next : { ...next, maxMinutes: defaultDuration(measureLongest(next, [])) }
}
