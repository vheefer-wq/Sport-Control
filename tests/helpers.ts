import { DEFAULT_STEPS, PRESETS } from '../src/data/equipment.ts'
import { DAY_MS } from '../src/engine/dates.ts'
import { allMuscles } from '../src/engine/duration.ts'
import type { ExerciseSession, Profile } from '../src/engine/types.ts'

export const NOW = new Date(2026, 5, 15, 12).getTime()

export const profile = (over: Partial<Profile> = {}): Profile => ({
  id: 'profiel', createdAt: NOW, trainingDays: [0, 2, 4], experience: 'gemiddeld', equipment: PRESETS.sportschool, perMuscle: allMuscles(1), dayMuscles: null, repRange: null,
  maxMinutes: 60, loadSteps: DEFAULT_STEPS, sets: 3, restCompound: 150, restIsolation: 75, sound: true, vibration: true, keepAwake: true, ...over,
})

/** Eén eerdere training, `daysAgo` dagen geleden. */
export const session = (daysAgo: number, weight: number, reps: number[], over: Partial<ExerciseSession> = {}): ExerciseSession => ({
  sessionId: `s${daysAgo}`, date: NOW - daysAgo * DAY_MS, plannedSets: 3, light: false, sets: reps.map((r) => ({ weight, reps: r })), ...over,
})
