import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createActions } from '../src/data/actions.ts'
import { SportControlDB } from '../src/data/db.ts'
import { daysComplete, defaultProfile, measureLongest, syncDayMuscles, withDefaults } from '../src/data/defaults.ts'
import { PRESETS } from '../src/data/equipment.ts'
import { EXERCISES, getExercise } from '../src/data/exercises.ts'
import { createRepository, parseBackup } from '../src/data/repo.ts'
import { addDays, fromISO } from '../src/engine/dates.ts'
import { allMuscles } from '../src/engine/duration.ts'
import { canDo, clashes, generateProgram, proposeDayMuscles } from '../src/engine/generator.ts'
import { configFor } from '../src/engine/progression.ts'
import { buildSchedule, moveFixedDay, openThisWeek } from '../src/engine/schedule.ts'
import { MUSCLES, type Profile } from '../src/engine/types.ts'
import { t } from '../src/i18n/nl.ts'
import { profile } from './helpers.ts'

const MON = '2026-06-15'
const own = (over: Partial<Profile> = {}) => profile({ trainingDays: [0, 2, 4], dayMuscles: { 0: ['borst', 'triceps'], 2: ['quadriceps', 'kuiten'], 4: ['borst', 'rug'] }, perMuscle: allMuscles(2), ...over })
const make = (p: Profile, previous?: ReturnType<typeof generateProgram>, today = MON) => generateProgram({ library: EXERCISES, profile: p, blockStart: MON, today, previous })
const done = (date: string, dayId: string) => ({ id: `s-${date}`, dayId, startedAt: fromISO(date).getTime(), finishedAt: fromISO(date).getTime() + 1 })

describe('zelf gekozen spiergroepen', () => {
  it('elke dag krijgt precies de gekozen spiergroepen en aantallen', () => {
    const p = own()
    for (const day of make(p).days) {
      expect([...day.muscles].sort()).toEqual([...p.dayMuscles![day.weekday!]!].sort())
      for (const m of day.muscles) expect(day.exercises.filter((e) => e.muscle === m)).toHaveLength(2)
      expect(day.exercises.every((e) => day.muscles.includes(e.muscle))).toBe(true)
    }
  })
  it('een spiergroep die terugkomt krijgt andere bewegingen voorop', () => {
    const chest = make(own({ perMuscle: allMuscles(1) })).days.map((d) => d.exercises.find((e) => e.muscle === 'borst')?.exerciseId)
    expect(chest[0]).toBeTruthy()
    expect(chest[2]).not.toBe(chest[0])
  })
  it('gebruikt alleen eigen apparaten, zonder dubbele beweging, en meldt tekorten', () => {
    for (const equipment of Object.values(PRESETS)) for (const n of [1, 2, 3, 4]) {
      const p = own({ equipment, perMuscle: allMuscles(n), dayMuscles: { 0: [...MUSCLES], 2: ['biceps'], 4: ['buik', 'billen'] } })
      for (const day of make(p).days) {
        const list = day.exercises.map((e) => getExercise(e.exerciseId))
        expect(list.every((e) => canDo(e, equipment))).toBe(true)
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => expect(clashes(a.pattern, b.pattern)).toBe(false)))
        for (const m of day.muscles) {
          const short = day.shortages.find((s) => s.muscle === m)
          expect(day.exercises.filter((e) => e.muscle === m).length + (short ? short.wanted - short.found : 0)).toBe(n)
        }
      }
    }
  })
  it('sportdagen wijzigen houdt keuzes en geeft een nieuwe dag een voorstel', () => {
    const next = syncDayMuscles(own({ trainingDays: [0, 1] }))
    expect(next.dayMuscles![0]).toEqual(['borst', 'triceps'])
    expect(next.dayMuscles![1]!.length).toBeGreaterThan(0)
    expect(next.dayMuscles![2]).toBeUndefined()
    expect(daysComplete(next)).toBe(true)
    expect(daysComplete({ ...next, dayMuscles: { ...next.dayMuscles, 1: [] } })).toBe(false)
  })
  it('standaardkeuzes passen binnen de standaardduur', () => {
    for (let n = 1; n <= 6; n++) {
      const p = withDefaults({ ...defaultProfile(), trainingDays: ([0, 1, 2, 3, 4, 5] as const).slice(0, n), dayMuscles: {} }, { counts: false, duration: false })
      expect(p.dayMuscles).toEqual(proposeDayMuscles(p.trainingDays))
      expect(measureLongest(p, [])).toBeLessThanOrEqual(p.maxMinutes)
    }
  })
  it('naam volgt uit de spiergroepen', () => {
    const name = (muscles: Profile['dayMuscles'] extends infer D | null ? NonNullable<D>[keyof NonNullable<D>] : never) => t.dayName({ kind: 'eigen', variant: null, muscles })
    expect(name(['triceps', 'borst'])).toBe('Borst en triceps')
    expect(name(['borst', 'rug', 'schouders', 'biceps'])).toBe('Boven')
    expect(name(['quadriceps', 'hamstrings', 'billen', 'buik'])).toBe('Onder')
    expect(name([...MUSCLES])).toBe('Full body')
  })
})

describe('vaste dagen', () => {
  const program = make(own())
  const days = own().trainingDays
  const row = (p: typeof program, sessions: ReturnType<typeof done>[], today: string) => buildSchedule(p, days, sessions, MON, 7, today).map((d) => d.dayId)

  it('een gemiste dag verschuift de andere dagen niet, maar blijft deze week open', () => {
    expect(row(program, [], addDays(MON, 1))).toEqual([null, null, 'eigen-2', null, 'eigen-4', null, null])
    expect(openThisWeek(program, [], addDays(MON, 1))).toEqual([{ dayId: 'eigen-0', date: MON }])
    expect(openThisWeek(program, [done(addDays(MON, 1), 'eigen-0')], addDays(MON, 2))).toEqual([])
    expect(openThisWeek(program, [], addDays(MON, 7))).toEqual([])
  })
  it('eerder gedaan in de week staat er niet nog een keer', () => {
    expect(row(program, [done(MON, 'eigen-4')], MON)).toEqual(['eigen-4', null, 'eigen-2', null, null, null, null])
    expect(openThisWeek(program, [done(MON, 'eigen-4')], addDays(MON, 1))).toEqual([{ dayId: 'eigen-0', date: MON }])
  })
  it('verplaatsen geldt eenmalig en is terug te draaien', () => {
    const moved = moveFixedDay({}, program.days, MON, addDays(MON, 1))
    expect(row({ ...program, dayOverrides: moved }, [], MON)).toEqual([null, 'eigen-0', 'eigen-2', null, 'eigen-4', null, null])
    expect(openThisWeek({ ...program, dayOverrides: moved }, [], MON)).toEqual([])
    expect(moveFixedDay(moved, program.days, addDays(MON, 1), MON)).toEqual({})
  })
  it('een net toegevoegde dag telt niet als gemist', () => {
    const wed = addDays(MON, 2)
    const changed = make(own({ dayMuscles: { 0: ['rug'], 2: ['quadriceps', 'kuiten'], 4: ['borst', 'rug'] } }), program, wed)
    expect(openThisWeek(changed, [], wed)).toEqual([])
    expect(openThisWeek(make(own(), program, wed), [], wed)).toEqual([{ dayId: 'eigen-0', date: MON }])
  })
  it('wisselen van indeling neemt verschoven dagen niet mee', () => {
    expect(make(own({ dayMuscles: null }), { ...program, dayOverrides: { [MON]: false } }).dayOverrides).toEqual({})
  })
})

describe('eigen herhalingen', () => {
  const p = own({ repRange: { min: 8, max: 12 } })
  it('geldt voor alle oefeningen, behalve op tijd of met een eigen instelling', () => {
    expect(configFor(getExercise('squat'), p)).toMatchObject({ repMin: 8, repMax: 12 })
    expect(configFor(getExercise('plank'), p)).toMatchObject({ repMin: 30, repMax: 60 })
    expect(configFor(getExercise('squat'), p, { exerciseId: 'squat', repMin: 5, repMax: 6 })).toMatchObject({ repMin: 5, repMax: 6 })
  })
})

describe('opslag', () => {
  it('training onthoudt de spiergroepen, ook na een wijziging', async () => {
    const repo = createRepository(new SportControlDB('eigen-1'))
    const act = createActions(repo, () => fromISO(MON).getTime())
    await act.saveProfileAndRebuild(own())
    const s = await act.startWorkout('eigen-0')
    expect(s.dayMuscles).toEqual(expect.arrayContaining(['borst', 'triceps']))
  })
  it('versie 1 wordt bijgewerkt, in de database en in een back-up', async () => {
    const { dayMuscles: _a, repRange: _b, ...v1 } = profile()
    const old = new Dexie('oud')
    old.version(1).stores({ profile: 'id', program: 'id', prefs: 'exerciseId', sessions: 'id, startedAt', sets: 'id, sessionId, exerciseId, doneAt' })
    await old.table('profile').put(v1)
    old.close()
    const repo = createRepository(new SportControlDB('oud'))
    expect(await repo.getProfile()).toEqual(profile())
    await createActions(repo).saveProfileAndRebuild(profile())
    const backup = await repo.exportAll()
    const parsed = parseBackup(JSON.stringify({ ...backup, schemaVersion: 1, data: { ...backup.data, profile: [v1] } }))
    expect(parsed.schemaVersion).toBe(2)
    expect(parsed.data.profile[0]).toEqual(profile())
  })
})
