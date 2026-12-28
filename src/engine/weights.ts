import type { Equipment, Exercise, Load, LoadStep } from './types.ts'

const clean = (n: number) => Math.round(n * 1000) / 1000

/** Welke gewichtsstap geldt, afhankelijk van wat er staat (goblet squat kan met dumbbell of kettlebell). */
export function loadFor(exercise: Exercise, equipment: readonly Equipment[]): Load {
  if (exercise.load === 'dumbbells' && !equipment.includes('dumbbells') && equipment.includes('kettlebells')) return 'kettlebells'
  return exercise.load
}

/** Fijne stappen bij het invullen; het laagste en hoogste gewicht blijven gelden. */
export const withStep = (s: LoadStep, step: number | undefined): LoadStep => (step ? { ...s, step } : s)
export const FINE_STEP = 0.5

const clampToRange = (weight: number, s: LoadStep) => Math.min(Math.max(weight, s.min), s.max ?? Infinity)

/** Dichtstbijzijnde gewicht dat bestaat. */
export function roundToExisting(weight: number, s: LoadStep): number {
  return clean(clampToRange(s.min + Math.round((weight - s.min) / s.step) * s.step, s))
}

/** Eerstvolgende zwaardere gewicht, of null als het niet zwaarder kan. */
export function nextUp(weight: number, s: LoadStep): number | null {
  if (weight < s.min) return s.min
  const next = clean(s.min + (Math.floor((weight - s.min) / s.step + 1e-6) + 1) * s.step)
  return s.max !== undefined && next > s.max ? null : next
}

/** Eerstvolgende lichtere gewicht, of null als dit al het lichtste is. */
export function nextDown(weight: number, s: LoadStep): number | null {
  if (weight <= s.min) return null
  return clean(s.min + (Math.ceil((weight - s.min) / s.step - 1e-6) - 1) * s.step)
}

/** Ongeveer 10% lager, altijd echt lichter en altijd een bestaand gewicht. null als het niet lichter kan. */
export function tenPercentLower(weight: number, s: LoadStep): number | null {
  const lower = nextDown(weight, s)
  if (lower === null) return null
  const target = roundToExisting(weight * 0.9, s)
  return target < weight ? target : lower
}

/** Omrekening naar totaal verplaatst gewicht: per hand telt dubbel, per kant ook. */
export function volumeOf(exercise: Exercise, weight: number, reps: number): number {
  if (exercise.weightMode === 'band' || exercise.metric === 'seconden') return 0
  return weight * reps * (exercise.weightMode === 'per-hand' ? 2 : 1) * (exercise.perSide ? 2 : 1)
}

/** Geschat 1RM, alleen zinvol voor 1 t/m 12 herhalingen met gewicht. */
export function estimate1RM(exercise: Exercise, weight: number, reps: number): number | null {
  if (exercise.metric === 'seconden' || exercise.weightMode === 'band' || exercise.weightMode === 'lichaam') return null
  if (weight <= 0 || reps < 1 || reps > 12) return null
  return weight * (1 + reps / 30)
}
