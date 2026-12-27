import type { ISODate, Weekday } from './types.ts'

export const DAY_MS = 86_400_000

/** Kalenderdatum in lokale tijd. */
export function toISO(time: number | Date): ISODate {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Middag, zodat zomertijd nooit een dag verschuift. */
export function fromISO(date: ISODate): Date {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = fromISO(date)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export const weekdayOf = (date: ISODate): Weekday => ((fromISO(date).getDay() + 6) % 7) as Weekday
export const weekStart = (date: ISODate): ISODate => addDays(date, -weekdayOf(date))
/** Verschil in kalenderdagen. */
export const daysBetween = (from: ISODate, to: ISODate): number =>
  Math.round((fromISO(to).getTime() - fromISO(from).getTime()) / DAY_MS)
