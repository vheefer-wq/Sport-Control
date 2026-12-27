import { MAX_COUNT } from '../engine/duration.ts'
import { groupByMuscle } from '../engine/session.ts'
import { groupOf, LEG_PARTS, type BodyPart, type Muscle, type MuscleGoal, type Profile, type Program, type Session, type Weekday } from '../engine/types.ts'

/** Stappen tussen versies van de opslag, gedeeld door de database en back-ups. */

const OLD_MUSCLES: BodyPart[] = ['borst', 'rug', 'schouders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'billen', 'kuiten', 'buik']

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
const isLeg = (m: string) => (LEG_PARTS as readonly string[]).includes(m)

/** Van versie 3 naar 4: benen krijgt samen evenveel oefeningen als de losse beenspieren op de drukste dag. */
export function mergeProfile(p: ProfileV3): Profile {
  const { quadriceps = 1, hamstrings = 1, billen = 1, kuiten = 1, ...rest } = p.perMuscle
  const legs = { quadriceps, hamstrings, billen, kuiten }
  const sum = (parts: readonly string[]) => parts.reduce((n, m) => n + (m in legs ? legs[m as keyof typeof legs] : 0), 0)
  const busiest = p.dayMuscles ? Math.max(0, ...Object.values(p.dayMuscles).map(sum)) || 2 : p.trainingDays.length <= 3 ? 2 * Math.max(...Object.values(legs)) : sum(LEG_PARTS)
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
