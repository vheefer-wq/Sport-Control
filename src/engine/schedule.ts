import { addDays, daysBetween, toISO, weekdayOf, weekStart } from './dates.ts'
import { BLOCK_WEEKS } from './generator.ts'
import type { ISODate, Program, ProgramDay, Session, Weekday } from './types.ts'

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
 * Bij vaste dagen blijft elke training op zijn eigen dag; is hij die week al gedaan, dan is de dag vrij.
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
    const doneInWeek = new Set([...done].map(([date, s]) => `${weekStart(date)}:${s.dayId}`))
    for (let i = 0; i < span; i++) {
      const date = addDays(today, i)
      const dayId = fixedOn(date, plan.days!, plan.dayOverrides)
      if (dayId && !done.has(date) && !doneInWeek.has(`${weekStart(date)}:${dayId}`)) upcoming.set(date, dayId)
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

/** Verplaatst een training met een vaste dag, eenmalig. */
export function moveFixedDay(overrides: Program['dayOverrides'], days: FixedDay[], from: ISODate, to: ISODate): Program['dayOverrides'] {
  const dayId = fixedOn(from, days, overrides)
  if (!dayId) return overrides
  const next = { ...overrides, [from]: false, [to]: dayId }
  const usual = (date: ISODate) => days.find((d) => d.weekday === weekdayOf(date))?.id
  if (usual(from) === undefined) delete next[from]
  if (usual(to) === dayId) delete next[to]
  return next
}

/** Vaste trainingen die deze week al aan de beurt waren, nog niet gedaan zijn en ook niet later deze week staan. */
export function openThisWeek(plan: Plan, sessions: Pick<Session, 'dayId' | 'finishedAt' | 'startedAt'>[], today: ISODate): { dayId: string; date: ISODate }[] {
  if (!hasFixedDays(plan.days)) return []
  const monday = weekStart(today)
  const done = new Set(sessions.filter((s) => s.finishedAt !== null && toISO(s.startedAt) >= monday).map((s) => s.dayId))
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return plan.days!.flatMap((day) => {
    const planned = dates.filter((date) => fixedOn(date, plan.days!, plan.dayOverrides) === day.id)
    const last = planned.at(-1)
    return !last || last >= today || last < (day.since ?? '') || done.has(day.id) ? [] : [{ dayId: day.id, date: last }]
  })
}

export const blockFinished = (blockStart: ISODate, today: ISODate): boolean => daysBetween(blockStart, today) >= BLOCK_WEEKS * 7
