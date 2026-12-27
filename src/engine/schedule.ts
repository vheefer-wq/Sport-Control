import { addDays, daysBetween, toISO, weekdayOf } from './dates.ts'
import { BLOCK_WEEKS } from './generator.ts'
import type { ISODate, Program, Session, Weekday } from './types.ts'

export interface ScheduleDay {
  date: ISODate
  /** gedaan: training afgerond. gepland: staat klaar. rust: geen training. */
  status: 'gedaan' | 'gepland' | 'rust'
  dayId: string | null
  sessionId: string | null
}

type Plan = Pick<Program, 'queue' | 'dayOverrides'>

export const isTrainingDay = (date: ISODate, trainingDays: Weekday[], overrides: Program['dayOverrides']): boolean =>
  overrides[date] ?? trainingDays.includes(weekdayOf(date))

/**
 * Agenda vanaf `start`. Het verleden toont wat echt gedaan is; vanaf vandaag wordt de rij uitgedeeld over de sportdagen.
 * Een gemiste dag verbruikt niets, dus die training staat vanzelf op de volgende sportdag.
 */
export function buildSchedule(
  plan: Plan, trainingDays: Weekday[], sessions: Pick<Session, 'id' | 'dayId' | 'finishedAt' | 'startedAt'>[],
  start: ISODate, length: number, today: ISODate,
): ScheduleDay[] {
  const done = new Map<ISODate, { id: string; dayId: string }>()
  for (const s of sessions) if (s.finishedAt !== null) done.set(toISO(s.startedAt), { id: s.id, dayId: s.dayId })

  const upcoming = new Map<ISODate, string>()
  if (plan.queue.length > 0) {
    const span = Math.max(0, daysBetween(today, start) + length)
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

export const blockFinished = (blockStart: ISODate, today: ISODate): boolean => daysBetween(blockStart, today) >= BLOCK_WEEKS * 7
