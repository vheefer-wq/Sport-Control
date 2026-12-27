import { describe, expect, it } from 'vitest'
import { addDays, fromISO, weekdayOf, weekStart } from '../src/engine/dates.ts'
import { blockFinished, buildSchedule, completeInQueue, moveTrainingDay, promoteInQueue } from '../src/engine/schedule.ts'
import type { Weekday } from '../src/engine/types.ts'

const MON = '2026-06-15'
const days: Weekday[] = [0, 2, 4]
const plan = { queue: ['a', 'b', 'c'], dayOverrides: {} }
const done = (date: string, dayId: string) => ({ id: `s-${date}`, dayId, startedAt: fromISO(date).getTime(), finishedAt: fromISO(date).getTime() + 1 })
const row = (s: ReturnType<typeof buildSchedule>) => s.map((d) => d.dayId)

describe('week', () => {
  it('begint op maandag', () => {
    expect(weekdayOf(MON)).toBe(0)
    expect(weekStart('2026-06-21')).toBe(MON)
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
  })
  it('deelt de rij uit over de sportdagen', () => {
    expect(row(buildSchedule(plan, days, [], MON, 7, MON))).toEqual(['a', null, 'b', null, 'c', null, null])
  })
  it('telt volgende week door', () => {
    expect(row(buildSchedule({ ...plan, queue: ['a', 'b'] }, days, [], addDays(MON, 7), 7, MON))).toEqual(['b', null, 'a', null, 'b', null, null])
  })
})

describe('gemiste dag', () => {
  it('schuift door naar de volgende sportdag zonder iets te laten vallen', () => {
    const week = buildSchedule(plan, days, [], MON, 7, addDays(MON, 1))
    expect(week[0]).toMatchObject({ status: 'rust', dayId: null })
    expect(row(week)).toEqual([null, null, 'a', null, 'b', null, null])
    expect(row(buildSchedule(plan, days, [], addDays(MON, 7), 7, addDays(MON, 1)))).toEqual(['c', null, 'a', null, 'b', null, null])
  })
  it('een afgeronde training gaat achteraan', () => {
    const queue = completeInQueue(plan.queue, 'a')
    expect(queue).toEqual(['b', 'c', 'a'])
    const week = buildSchedule({ queue, dayOverrides: {} }, days, [done(MON, 'a')], MON, 7, MON)
    expect(week[0]).toMatchObject({ status: 'gedaan', dayId: 'a' })
    expect(row(week)).toEqual(['a', null, 'b', null, 'c', null, null])
  })
  it('buiten de volgorde trainen houdt de overgeslagen training vooraan', () => {
    expect(completeInQueue(plan.queue, 'b')).toEqual(['a', 'c', 'b'])
    expect(promoteInQueue(plan.queue, 'c')).toEqual(['c', 'a', 'b'])
  })
})

it('dag verschuiven en weer terugzetten', () => {
  const moved = moveTrainingDay({}, days, MON, addDays(MON, 1))
  expect(row(buildSchedule({ ...plan, dayOverrides: moved }, days, [], MON, 7, MON))).toEqual([null, 'a', 'b', null, 'c', null, null])
  expect(moveTrainingDay(moved, days, addDays(MON, 1), MON)).toEqual({})
})

it('blok is klaar na 6 weken', () => {
  expect(blockFinished(MON, addDays(MON, 41))).toBe(false)
  expect(blockFinished(MON, addDays(MON, 42))).toBe(true)
})
