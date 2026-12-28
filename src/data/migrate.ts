import { MAX_COUNT } from '../engine/duration.ts'
import { groupByMuscle } from '../engine/session.ts'
import { getExercise, hasExercise } from './exercises.ts'
import { type BodyPart, type Muscle, type MuscleGoal, type Profile, type Program, type Session, type Weekday } from '../engine/types.ts'

/** Stappen tussen versies van de opslag, gedeeld door de database en back-ups. */

const OLD_MUSCLES: BodyPart[] = ['borst', 'rug', 'schouders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'billen', 'kuiten', 'buik']

/** In versie 4 en 5 hoorden billen nog bij benen. */
const OLD_LEGS = ['quadriceps', 'hamstrings', 'billen', 'kuiten'] as const
const groupOf = (m: BodyPart | Muscle): Muscle => (isLeg(m) ? 'benen' : (m as Muscle))

/** Profiel tot en met versie 3, met tien spiergroepen. */
export type ProfileV3 = Omit<Profile, 'perMuscle' | 'dayMuscles' | 'goals'> & {
  perMuscle: Partial<Record<BodyPart, number>>
  dayMuscles: Partial<Record<Weekday, BodyPart[]>> | null
  goals: Partial<Record<BodyPart, MuscleGoal>>
}
type OldProfile = Omit<ProfileV3, 'goals' | 'dayMuscles'> & Partial<ProfileV3> & { repRange?: { min: number; max: number } | null }

/** Van versie 1 of 2 naar 3. Eén herhalingsbereik voor alles wordt een doel per spiergroep. */
export function upgradeProfile({ repRange, ...p }: OldProfile): ProfileV3 {
  const goals = repRange ? Object.fromEntries(OLD_MUSCLES.map((m) => [m, { sets: p.sets, repMin: repRange.min, repMax: repRange.max }])) : {}
  return { ...p, dayMuscles: p.dayMuscles ?? null, goals: p.goals ?? goals }
}

const merge = (list: (BodyPart | Muscle)[]): Muscle[] => [...new Set(list.map(groupOf))]
const isLeg = (m: string) => (OLD_LEGS as readonly string[]).includes(m)

/** Van versie 3 naar 4: benen krijgt samen evenveel oefeningen als de losse beenspieren op de drukste dag. */
export function mergeProfile(p: ProfileV3): Profile {
  const { quadriceps = 1, hamstrings = 1, billen = 1, kuiten = 1, ...rest } = p.perMuscle
  const legs = { quadriceps, hamstrings, billen, kuiten }
  const sum = (parts: readonly string[]) => parts.reduce((n, m) => n + (m in legs ? legs[m as keyof typeof legs] : 0), 0)
  const busiest = p.dayMuscles ? Math.max(0, ...Object.values(p.dayMuscles).map(sum)) || 2 : p.trainingDays.length <= 3 ? 2 * Math.max(...Object.values(legs)) : sum(OLD_LEGS)
  const goals: Profile['goals'] = {}
  for (const m of OLD_MUSCLES) { const goal = p.goals[m]; if (goal) goals[groupOf(m)] ??= goal }
  return {
    ...p, goals, perMuscle: { ...rest, benen: Math.min(MAX_COUNT, busiest) } as Profile['perMuscle'],
    dayMuscles: p.dayMuscles && Object.fromEntries(Object.entries(p.dayMuscles).map(([d, list]) => [d, merge(list)])),
  }
}

export const mergeProgram = (p: Program): Program => ({
  ...p,
  days: p.days.map((d) => {
    const legs = d.shortages.filter((s) => isLeg(s.muscle))
    const total = (key: 'wanted' | 'found') => legs.reduce((n, s) => n + s[key], 0)
    return {
      ...d, muscles: merge(d.muscles), exercises: d.exercises.map((e) => ({ ...e, muscle: groupOf(e.muscle) })),
      shortages: [...d.shortages.filter((s) => !isLeg(s.muscle)), ...(legs.length ? [{ muscle: 'benen' as const, wanted: total('wanted'), found: total('found') }] : [])],
    }
  }),
})

export const mergeSession = (s: Session): Session => ({
  ...s, ...(s.dayMuscles ? { dayMuscles: merge(s.dayMuscles) } : {}), entries: s.entries.map((e) => ({ ...e, muscle: groupOf(e.muscle) })),
})

/** Van versie 4 naar 5: oefeningen staan per spiergroep bij elkaar. */
export const groupProgram = (p: Program): Program => ({ ...p, days: p.days.map((d) => ({ ...d, exercises: groupByMuscle(d.exercises) })) })

const isGlutes = (id: string) => hasExercise(id) && getExercise(id).primary === 'billen'
/** Billen direct na benen, zoals de schemabouwer ze ook zet. */
const addGlutes = (list: Muscle[]): Muscle[] => (list.includes('billen') ? list : list.includes('benen') ? list.flatMap((m): Muscle[] => (m === 'benen' ? ['benen', 'billen'] : [m])) : [...list, 'billen'])

/** Van versie 5 naar 6: billen zijn een eigen spiergroep. De oefeningen zelf blijven allemaal staan. */
export function splitGlutes(profile: Profile, program: Program | undefined): { profile: Profile; program: Program | undefined } {
  const count = (d: Program['days'][number]) => d.exercises.filter((e) => isGlutes(e.exerciseId)).length
  const most = Math.max(0, ...(program?.days.map(count) ?? []))
  const goal = profile.goals.benen
  const dayMuscles = profile.dayMuscles && { ...profile.dayMuscles }
  const days = program?.days.map((d) => {
    if (count(d) === 0) return d
    if (dayMuscles && d.weekday !== undefined && dayMuscles[d.weekday]) dayMuscles[d.weekday] = addGlutes(dayMuscles[d.weekday]!)
    return { ...d, muscles: addGlutes(d.muscles), exercises: groupByMuscle(d.exercises.map((e) => (isGlutes(e.exerciseId) ? { ...e, muscle: 'billen' as const } : e))) }
  })
  return {
    profile: {
      ...profile, dayMuscles, goals: goal && !profile.goals.billen ? { ...profile.goals, billen: goal } : profile.goals,
      perMuscle: { ...profile.perMuscle, benen: Math.max(1, profile.perMuscle.benen - most), billen: Math.max(1, most) },
    },
    program: program && { ...program, days: days! },
  }
}
export const splitGlutesSession = (s: Session): Session => ({ ...s, entries: groupByMuscle(s.entries.map((e) => (isGlutes(e.exerciseId) ? { ...e, muscle: 'billen' as const } : e))) })
