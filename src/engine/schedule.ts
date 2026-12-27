import { addDays, daysBetween, toISO, weekdayOf, weekStart } from './dates.ts'
import { BLOCK_WEEKS, fixedId } from './generator.ts'
import type { ISODate, Profile, Program, ProgramDay, Session, Weekday } from './types.ts'

export interface ScheduleDay {
  date: ISODate
  /** gedaan: training afgerond. gepland: staat klaar. rust: geen training. */
  status: 'gedaan' | 'gepland' | 'rust'
  dayId: string | null
  sessionId: string | null
}

type FixedDay = Pick<ProgramDay, 'id' | 'weekday' | 'since'>
type Plan = Pick<Program, 'queue' | 'dayOverrides'> & { days?: FixedDay[] }

/** Zelf gekozen spiergroepen horen bij een vaste dag; anders is het een doorlopende rij. */
export const hasFixedDays = (days: FixedDay[] | undefined): boolean => days?.some((d) => d.weekday !== undefined) ?? false

export const isTrainingDay = (date: ISODate, trainingDays: Weekday[], overrides: Program['dayOverrides']): boolean =>
  Boolean(overrides[date] ?? trainingDays.includes(weekdayOf(date)))

/** Welke training op deze datum hoort bij vaste dagen. */
function fixedOn(date: ISODate, days: FixedDay[], overrides: Program['dayOverrides']): string | undefined {
  const moved = overrides[date]
  if (moved === false) return undefined
  if (typeof moved === 'string') return days.find((d) => d.id === moved)?.id
  return days.find((d) => d.weekday === weekdayOf(date))?.id
}

/**
 * Agenda vanaf `start`. Het verleden toont wat echt gedaan is; vanaf vandaag wordt de rij uitgedeeld over de sportdagen.
 * Een gemiste dag verbruikt niets, dus die training staat vanzelf op de volgende sportdag.
 * Bij vaste dagen blijft elke training op zijn eigen dag; is hij al eerder gedaan, dan is die dag vrij.
 */
export function buildSchedule(
  plan: Plan, trainingDays: Weekday[], sessions: Pick<Session, 'id' | 'dayId' | 'finishedAt' | 'startedAt'>[],
  start: ISODate, length: number, today: ISODate,
): ScheduleDay[] {
  const done = new Map<ISODate, { id: string; dayId: string }>()
  for (const s of sessions) if (s.finishedAt !== null) done.set(toISO(s.startedAt), { id: s.id, dayId: s.dayId })

  const upcoming = new Map<ISODate, string>()
  const span = Math.max(0, daysBetween(today, start) + length)
  if (hasFixedDays(plan.days)) {
    const used = usedDates(plan, sessions)
    for (let i = 0; i < span; i++) {
      const date = addDays(today, i)
      const dayId = fixedOn(date, plan.days!, plan.dayOverrides)
      if (dayId && !done.has(date) && !used.has(date)) upcoming.set(date, dayId)
    }
  } else if (plan.queue.length > 0) {
    let index = 0
    for (let i = 0; i < span; i++) {
      const date = addDays(today, i)
      if (done.has(date) || !isTrainingDay(date, trainingDays, plan.dayOverrides)) continue
      upcoming.set(date, plan.queue[index % plan.queue.length]!)
      index++
    }
  }

  return Array.from({ length }, (_, i): ScheduleDay => {
    const date = addDays(start, i)
    const finished = done.get(date)
    if (finished) return { date, status: 'gedaan', dayId: finished.dayId, sessionId: finished.id }
    const planned = upcoming.get(date)
    return planned ? { date, status: 'gepland', dayId: planned, sessionId: null } : { date, status: 'rust', dayId: null, sessionId: null }
  })
}

/** Een afgeronde training gaat achteraan in de rij; de rest houdt zijn plek. */
export const completeInQueue = (queue: string[], dayId: string): string[] =>
  queue.includes(dayId) ? [...queue.filter((id) => id !== dayId), dayId] : queue

/** Deze training als eerstvolgende. */
export const promoteInQueue = (queue: string[], dayId: string): string[] =>
  queue.includes(dayId) ? [dayId, ...queue.filter((id) => id !== dayId)] : queue

export function moveTrainingDay(overrides: Program['dayOverrides'], trainingDays: Weekday[], from: ISODate, to: ISODate): Program['dayOverrides'] {
  const next = { ...overrides, [from]: false, [to]: true }
  for (const date of [from, to]) if (trainingDays.includes(weekdayOf(date)) === next[date]) delete next[date]
  return next
}

type DoneSession = Pick<Session, 'dayId' | 'finishedAt' | 'startedAt'>

/**
 * Datums waarvan de vaste training al gedaan is, ook als dat op een andere dag was.
 * Eerst telt de laatste gemiste keer; anders de eerstvolgende, als die in dezelfde week of binnen 3 dagen valt.
 */
function usedDates(plan: Plan, sessions: DoneSession[]): Set<ISODate> {
  const used = new Set<ISODate>()
  for (const s of sessions.filter((x) => x.finishedAt !== null).sort((a, b) => a.startedAt - b.startedAt)) {
    const date = toISO(s.startedAt)
    const since = plan.days?.find((d) => d.id === s.dayId)?.since ?? ''
    if (date < since) continue
    const free = (d: ISODate) => d >= since && !used.has(d) && fixedOn(d, plan.days!, plan.dayOverrides) === s.dayId
    const back = Array.from({ length: 7 }, (_, i) => addDays(date, -i)).find(free)
    const ahead = Array.from({ length: 6 }, (_, i) => addDays(date, i + 1)).find((d) => free(d) && (weekStart(d) === weekStart(date) || daysBetween(date, d) <= 3))
    const hit = back ?? ahead
    if (hit) used.add(hit)
  }
  return used
}

/** Legt vast wat er op een datum staat; gelijk aan het vaste rooster is geen afwijking. */
function place(overrides: Program['dayOverrides'], days: FixedDay[], date: ISODate, dayId: string | undefined): void {
  if (days.find((d) => d.weekday === weekdayOf(date))?.id === dayId) delete overrides[date]
  else overrides[date] = dayId ?? false
}

/** Laat een training één keer vervallen. */
export function skipFixedDay(overrides: Program['dayOverrides'], days: FixedDay[], date: ISODate): Program['dayOverrides'] {
  const next = { ...overrides }
  place(next, days, date, undefined)
  return next
}

/**
 * Verplaatst een training met een vaste dag, eenmalig.
 * Staat er op de nieuwe dag al iets, dan schuift dat een dag op, en zo door tot de eerste vrije dag.
 * Is er een week lang geen vrije dag, dan wisselen de twee trainingen.
 */
export function moveFixedDay(plan: Pick<Program, 'dayOverrides'> & { days: FixedDay[] }, sessions: DoneSession[], from: ISODate, to: ISODate): Program['dayOverrides'] {
  const { days, dayOverrides } = plan
  const dayId = fixedOn(from, days, dayOverrides)
  if (!dayId || from === to) return dayOverrides
  const used = usedDates({ queue: [], ...plan }, sessions)
  const next = skipFixedDay(dayOverrides, days, from)
  const occupant = (date: ISODate) => (used.has(date) ? undefined : fixedOn(date, days, next))
  const swapped = occupant(to)
  let carry = dayId
  for (let i = 0; i < 7; i++) {
    const date = addDays(to, i)
    const there = occupant(date)
    place(next, days, date, carry)
    if (!there) return next
    carry = there
  }
  const swap = skipFixedDay(dayOverrides, days, from)
  place(swap, days, to, dayId)
  place(swap, days, from, swapped)
  return swap
}

/**
 * Wisselt wat er op twee datums staat, eenmalig; zo werkt slepen in de week.
 * Komt de training uit het verleden, dan kan er niets terug naar die dag en schuift de rest door.
 */
export function swapFixedDates(plan: Pick<Program, 'dayOverrides'> & { days: FixedDay[] }, sessions: DoneSession[], from: ISODate, to: ISODate, today: ISODate): Program['dayOverrides'] {
  if (from < today) return moveFixedDay(plan, sessions, from, to)
  const { days, dayOverrides } = plan
  const dayId = fixedOn(from, days, dayOverrides)
  if (!dayId || from === to) return dayOverrides
  const there = usedDates({ queue: [], ...plan }, sessions).has(to) ? undefined : fixedOn(to, days, dayOverrides)
  const next = { ...dayOverrides }
  place(next, days, to, dayId)
  place(next, days, from, there)
  return next
}

/** In de doorlopende rij wisselen twee trainingen van plek. */
export const swapInQueue = (queue: string[], a: string, b: string): string[] => queue.map((id) => (id === a ? b : id === b ? a : id))

/** Trainingen van de afgelopen 6 dagen die nog niet gedaan of verplaatst zijn. */
export function openTrainings(plan: Plan, sessions: DoneSession[], today: ISODate): { dayId: string; date: ISODate }[] {
  if (!hasFixedDays(plan.days)) return []
  const used = usedDates(plan, sessions)
  return Array.from({ length: 6 }, (_, i) => addDays(today, i - 6)).flatMap((date) => {
    const dayId = fixedOn(date, plan.days!, plan.dayOverrides)
    return !dayId || used.has(date) || date < (plan.days!.find((d) => d.id === dayId)?.since ?? '') ? [] : [{ dayId, date }]
  })
}

/** Verdeelt een aantal trainingen gelijkmatig over de week, te beginnen op maandag. Dagen in `keep` blijven staan. */
export function spreadDays(count: number, keep: Weekday[] = []): Weekday[] {
  const wanted = Array.from({ length: count }, (_, i) => Math.floor((i * 7) / count) as Weekday)
  const chosen = keep.slice(0, count)
  for (const d of [...wanted, 0, 1, 2, 3, 4, 5, 6] as Weekday[]) if (chosen.length < count && !chosen.includes(d)) chosen.push(d)
  return chosen.sort((a, b) => a - b)
}

/** Wisselt twee weekdagen in de keuzes van de gebruiker; een lege dag wordt rust. */
export function swapWeekdays<P extends Pick<Profile, 'dayMuscles' | 'trainingDays'>>(profile: P, a: Weekday, b: Weekday): P {
  const other = (d: Weekday): Weekday => (d === a ? b : d === b ? a : d)
  return {
    ...profile, trainingDays: profile.trainingDays.map(other).sort((x, y) => x - y),
    dayMuscles: profile.dayMuscles && Object.fromEntries(Object.entries(profile.dayMuscles).map(([d, m]) => [other(Number(d) as Weekday), m])),
  }
}

/** Zelfde wissel in het schema: oefeningen en eigen aanpassingen verhuizen mee. Verschuivingen vanaf vandaag vervallen. */
export function swapProgramDays(program: Program, a: Weekday, b: Weekday, today: ISODate): Program {
  const days = program.days.map((d) => {
    const weekday = d.weekday === a ? b : d.weekday === b ? a : d.weekday
    return weekday === d.weekday ? d : { ...d, weekday, id: fixedId(weekday!), since: today }
  }).sort((x, y) => x.weekday! - y.weekday!)
  return { ...program, days, queue: days.map((d) => d.id), dayOverrides: Object.fromEntries(Object.entries(program.dayOverrides).filter(([date]) => date < today)) }
}

export const blockFinished = (blockStart: ISODate, today: ISODate): boolean => daysBetween(blockStart, today) >= BLOCK_WEEKS * 7
