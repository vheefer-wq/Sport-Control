import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { createActions } from '../src/data/actions.ts'
import { SportControlDB } from '../src/data/db.ts'
import { mergeProfile, splitGlutes, upgradeProfile } from '../src/data/migrate.ts'
import { daysComplete, defaultProfile, measureLongest, syncDayMuscles, withDefaults } from '../src/data/defaults.ts'
import { PRESETS } from '../src/data/equipment.ts'
import { EXERCISES, getExercise } from '../src/data/exercises.ts'
import { createRepository, parseBackup } from '../src/data/repo.ts'
import { addDays, DAY_MS, fromISO } from '../src/engine/dates.ts'
import { allMuscles } from '../src/engine/duration.ts'
import { canDo, clashes, generateProgram, proposeDayMuscles } from '../src/engine/generator.ts'
import { advise, configFor } from '../src/engine/progression.ts'
import { buildSchedule, moveFixedDay, openTrainings, skipFixedDay, spreadDays, swapFixedDates, swapInQueue, swapProgramDays, swapWeekdays } from '../src/engine/schedule.ts'
import { MUSCLES, type Profile } from '../src/engine/types.ts'
import { t } from '../src/i18n/nl.ts'
import { NOW, profile, session } from './helpers.ts'

const MON = '2026-06-15'
const own = (over: Partial<Profile> = {}) => profile({ trainingDays: [0, 2, 4], dayMuscles: { 0: ['borst', 'triceps'], 2: ['benen', 'buik'], 4: ['borst', 'rug'] }, perMuscle: allMuscles(2), ...over })
const make = (p: Profile, previous?: ReturnType<typeof generateProgram>, today = MON) => generateProgram({ library: EXERCISES, profile: p, blockStart: MON, today, previous })
const done = (date: string, dayId: string) => ({ id: `s-${date}`, dayId, startedAt: fromISO(date).getTime(), finishedAt: fromISO(date).getTime() + 1 })

/** Eerst alle even, dan alle oneven plekken. */
const mix = <T,>(list: T[]): T[] => [...list.filter((_, i) => i % 2 === 0), ...list.filter((_, i) => i % 2 === 1)]

describe('slepen in de week', () => {
  const program = make(own())
  const on = (overrides: typeof program.dayOverrides, sessions: ReturnType<typeof done>[] = [], today = MON) => buildSchedule({ ...program, dayOverrides: overrides }, [0, 2, 4], sessions, MON, 7, today).map((d) => d.dayId)
  const [a, b, c] = program.days.map((d) => d.id)
  const at = (n: number) => addDays(MON, n)
  it('wisselt twee trainingen, en alleen deze keer', () => {
    const next = swapFixedDates(program, [], at(0), at(2), MON)
    expect(on(next)).toEqual([b, null, a, null, c, null, null])
    expect(buildSchedule({ ...program, dayOverrides: next }, [0, 2, 4], [], at(7), 7, MON).map((d) => d.dayId)).toEqual([a, null, b, null, c, null, null])
  })
  it('op een rustdag blijft de oude dag vrij, en terugslepen laat niets achter', () => {
    const next = swapFixedDates(program, [], at(0), at(1), MON)
    expect(on(next)).toEqual([null, a, b, null, c, null, null])
    expect(swapFixedDates({ ...program, dayOverrides: next }, [], at(1), at(0), MON)).toEqual({})
  })
  it('een gemiste training wisselt niet terug naar het verleden', () => {
    const next = swapFixedDates(program, [], at(0), at(2), at(2))
    expect(on(next, [], at(2))).toEqual([null, null, a, b, c, null, null])
  })
  it('wisselt in de doorlopende rij', () => { expect(swapInQueue(['a', 'b', 'c'], 'a', 'c')).toEqual(['c', 'b', 'a']) })
})

describe('zelf gekozen spiergroepen', () => {
  it('elke dag krijgt precies de gekozen spiergroepen en aantallen', () => {
    const p = own()
    for (const day of make(p).days) {
      expect([...day.muscles].sort()).toEqual([...p.dayMuscles![day.weekday!]!].sort())
      for (const m of day.muscles) expect(day.exercises.filter((e) => e.muscle === m)).toHaveLength(2)
      expect(day.exercises.every((e) => day.muscles.includes(e.muscle))).toBe(true)
    }
  })
  it.each(Object.entries(PRESETS))('buik kan tot 10 verschillende oefeningen: %s', (_, equipment) => {
    const day = make(own({ equipment, dayMuscles: { 0: ['buik'], 2: ['buik'], 4: ['buik'] }, perMuscle: { ...allMuscles(1), buik: 10 } })).days[0]!
    expect(new Set(day.exercises.map((e) => e.exerciseId)).size).toBe(10)
    expect(day.shortages).toEqual([])
  })
  it('een spiergroep die terugkomt krijgt andere bewegingen voorop', () => {
    const chest = make(own({ perMuscle: allMuscles(1) })).days.map((d) => d.exercises.find((e) => e.muscle === 'borst')?.exerciseId)
    expect(chest[0]).toBeTruthy()
    expect(chest[2]).not.toBe(chest[0])
  })
  it('gebruikt alleen eigen apparaten, zonder dubbele beweging, en meldt tekorten', () => {
    for (const equipment of Object.values(PRESETS)) for (const n of [1, 2, 4, 10]) {
      const p = own({ equipment, perMuscle: allMuscles(n), dayMuscles: { 0: [...MUSCLES], 2: ['biceps'], 4: ['buik', 'benen'] } })
      for (const day of make(p).days) {
        const list = day.exercises.map((e) => getExercise(e.exerciseId))
        expect(list.every((e) => canDo(e, equipment))).toBe(true)
        expect(new Set(list.map((e) => e.id)).size).toBe(list.length)
        if (n === 1) list.forEach((a, i) => list.slice(i + 1).forEach((b) => expect(clashes(a.pattern, b.pattern)).toBe(false)))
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
  it('standaardaantallen passen binnen de standaardduur', () => {
    for (let n = 1; n <= 6; n++) {
      const days = ([0, 1, 2, 3, 4, 5] as const).slice(0, n)
      const p = withDefaults({ ...defaultProfile(), trainingDays: [...days], dayMuscles: proposeDayMuscles([...days]) }, { counts: false, duration: false })
      expect(measureLongest(p, [])).toBeLessThanOrEqual(p.maxMinutes)
    }
  })
  it('naam volgt uit de spiergroepen', () => {
    const name = (muscles: Profile['dayMuscles'] extends infer D | null ? NonNullable<D>[keyof NonNullable<D>] : never) => t.dayName({ kind: 'eigen', variant: null, muscles })
    expect(name(['triceps', 'borst'])).toBe('Borst en triceps')
    expect(name(['borst', 'rug', 'schouders', 'biceps'])).toBe('Boven')
    expect(name(['benen'])).toBe('Benen')
    expect(name([...MUSCLES])).toBe('Full body')
  })
})

describe('vaste dagen', () => {
  const program = make(own())
  const days = own().trainingDays
  const row = (p: typeof program, sessions: ReturnType<typeof done>[], today: string) => buildSchedule(p, days, sessions, MON, 7, today).map((d) => d.dayId)

  it('een gemiste dag verschuift de andere dagen niet, maar blijft deze week open', () => {
    expect(row(program, [], addDays(MON, 1))).toEqual([null, null, 'eigen-2', null, 'eigen-4', null, null])
    expect(openTrainings(program, [], addDays(MON, 1))).toEqual([{ dayId: 'eigen-0', date: MON }])
    expect(openTrainings(program, [done(addDays(MON, 1), 'eigen-0')], addDays(MON, 2))).toEqual([])
    expect(openTrainings(program, [], addDays(MON, 6)).map((x) => x.dayId)).toEqual(['eigen-0', 'eigen-2', 'eigen-4'])
    expect(openTrainings(program, [], addDays(MON, 7)).map((x) => x.dayId)).toEqual(['eigen-2', 'eigen-4'])
  })
  it('eerder gedaan in de week staat er niet nog een keer', () => {
    expect(row(program, [done(MON, 'eigen-4')], MON)).toEqual(['eigen-4', null, 'eigen-2', null, null, null, null])
    expect(openTrainings(program, [done(MON, 'eigen-4')], addDays(MON, 1))).toEqual([{ dayId: 'eigen-0', date: MON }])
  })
  const move = (from: number, to: number, base = program, sessions: ReturnType<typeof done>[] = []) => ({ ...base, dayOverrides: moveFixedDay(base, sessions, addDays(MON, from), addDays(MON, to)) })
  it('verplaatsen naar een vrije dag geldt eenmalig en is terug te draaien', () => {
    const moved = move(0, 1)
    expect(row(moved, [], MON)).toEqual([null, 'eigen-0', 'eigen-2', null, 'eigen-4', null, null])
    expect(openTrainings(moved, [], addDays(MON, 1))).toEqual([])
    expect(move(1, 0, moved).dayOverrides).toEqual({})
  })
  it('een bezette dag schuift door tot de eerste vrije dag, vooruit en terug', () => {
    expect(row(move(0, 2), [], MON)).toEqual([null, null, 'eigen-0', 'eigen-2', 'eigen-4', null, null])
    expect(row(move(4, 0), [], MON)).toEqual(['eigen-4', 'eigen-0', 'eigen-2', null, null, null, null])
    // Een gemiste training kan ook naar een bezette dag.
    expect(row(move(0, 2), [], addDays(MON, 2))).toEqual([null, null, 'eigen-0', 'eigen-2', 'eigen-4', null, null])
  })
  it('zonder vrije dagen wisselen twee trainingen', () => {
    const all = [0, 1, 2, 3, 4, 5, 6] as const
    const full = make(own({ trainingDays: [...all], dayMuscles: Object.fromEntries(all.map((d) => [d, ['borst']])) }))
    expect(buildSchedule(move(0, 1, full), [...all], [], MON, 7, MON).map((d) => d.dayId)).toEqual(['eigen-1', 'eigen-0', 'eigen-2', 'eigen-3', 'eigen-4', 'eigen-5', 'eigen-6'])
  })
  it('na verschuiven over de weekgrens blijft de volgende keer gewoon staan', () => {
    const moved = move(4, 7)
    const plan = (from: number, sessions: ReturnType<typeof done>[]) => buildSchedule(moved, days, sessions, addDays(MON, 7), 7, addDays(MON, from)).map((d) => d.dayId)
    expect(plan(5, [])).toEqual(['eigen-4', 'eigen-0', 'eigen-2', null, 'eigen-4', null, null])
    expect(plan(7, [done(addDays(MON, 7), 'eigen-4')])).toEqual(['eigen-4', 'eigen-0', 'eigen-2', null, 'eigen-4', null, null])
  })
  it('een late training telt voor de gemiste keer, een extra keer kost niets', () => {
    const next = (sessions: ReturnType<typeof done>[]) => buildSchedule(program, days, sessions, addDays(MON, 7), 7, addDays(MON, 6)).map((d) => d.dayId)
    expect(next([done(addDays(MON, 5), 'eigen-0')])[0]).toBe('eigen-0')
    expect(next([done(MON, 'eigen-0'), done(addDays(MON, 2), 'eigen-0')])[0]).toBe('eigen-0')
    // Twee dagen eerder dan gepland is wel die training.
    expect(next([done(MON, 'eigen-0'), done(addDays(MON, 5), 'eigen-0')])[0]).toBe(null)
  })
  it('overslaan laat alleen deze keer vervallen', () => {
    const skipped = { ...program, dayOverrides: skipFixedDay({}, program.days, MON) }
    expect(row(skipped, [], MON)).toEqual([null, null, 'eigen-2', null, 'eigen-4', null, null])
    expect(openTrainings(skipped, [], addDays(MON, 1))).toEqual([])
    expect(buildSchedule(skipped, days, [], addDays(MON, 7), 1, MON)[0]!.dayId).toBe('eigen-0')
  })
  it('voortaan op een andere dag: keuzes, oefeningen en rooster wisselen samen', () => {
    const p = swapWeekdays(own(), 0, 2)
    expect(p.dayMuscles).toEqual({ 0: ['benen', 'buik'], 2: ['borst', 'triceps'], 4: ['borst', 'rug'] })
    expect(swapWeekdays(own(), 0, 1).trainingDays).toEqual([1, 2, 4])
    const next = swapProgramDays({ ...program, dayOverrides: { [MON]: false, [addDays(MON, 4)]: false } }, 0, 2, addDays(MON, 1))
    expect(next.dayOverrides).toEqual({ [MON]: false })
    expect(next.days.map((d) => d.id)).toEqual(['eigen-0', 'eigen-2', 'eigen-4'])
    expect(next.days[1]!.exercises).toEqual(program.days[0]!.exercises)
    expect(next.queue).toEqual(next.days.map((d) => d.id))
    expect(openTrainings(next, [], addDays(MON, 2))).toEqual([])
  })
  it('trainingen verdelen begint op maandag', () => {
    expect(spreadDays(1)).toEqual([0])
    expect(spreadDays(3)).toEqual([0, 2, 4])
    expect(spreadDays(7)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(spreadDays(3, [3])).toEqual([0, 2, 3])
    for (let n = 1; n <= 7; n++) expect(new Set(spreadDays(n, [0, 5])).size).toBe(n)
  })
  it('een net toegevoegde dag telt niet als gemist', () => {
    const wed = addDays(MON, 2)
    const changed = make(own({ dayMuscles: { 0: ['rug'], 2: ['benen', 'buik'], 4: ['borst', 'rug'] } }), program, wed)
    expect(openTrainings(changed, [], wed)).toEqual([])
    expect(openTrainings(make(own(), program, wed), [], wed)).toEqual([{ dayId: 'eigen-0', date: MON }])
  })
  it('wisselen van indeling neemt verschoven dagen niet mee', () => {
    expect(make(own({ dayMuscles: null }), { ...program, dayOverrides: { [MON]: false } }).dayOverrides).toEqual({})
  })
})

describe('eigen sets en herhalingen', () => {
  const p = own({ goals: { benen: { sets: 4, repMin: 8, repMax: 8 }, buik: { sets: 2, repMin: 12, repMax: 12 } } })
  const squat = getExercise('squat')
  it('gelden per spiergroep, behalve bij een eigen instelling; tijd blijft in seconden', () => {
    expect(configFor(squat, p)).toMatchObject({ sets: 4, repMin: 8, repMax: 8 })
    expect(configFor(getExercise('bankdrukken'), p)).toMatchObject({ sets: 3, repMin: 6, repMax: 10 })
    expect(configFor(getExercise('plank'), p)).toMatchObject({ sets: 2, repMin: 30, repMax: 60 })
    expect(configFor(squat, p, { exerciseId: 'squat', sets: 5, repMin: 5, repMax: 6 })).toMatchObject({ sets: 5, repMin: 5, repMax: 6 })
  })
  const config = { sets: 3, repMin: 10, repMax: 10, restSec: 150 }
  const step = profile().loadSteps.halterstang
  it('vast aantal: gehaald is zwaarder, net niet gehaald is geen verlaging', () => {
    expect(advise(squat, config, step, [session(3, 60, [10, 10, 10])], NOW)).toMatchObject({ kind: 'omhoog', weight: 62.5, reps: [10, 10, 10] })
    expect(advise(squat, config, step, [session(6, 62.5, [9, 8, 8]), session(3, 62.5, [9, 9, 8])], NOW)).toMatchObject({ kind: 'gelijk', weight: 62.5, reps: [9, 9, 9] })
    expect(advise(squat, config, step, [session(6, 62.5, [7, 7, 6]), session(3, 62.5, [7, 7, 7])], NOW)).toMatchObject({ kind: 'omlaag', reps: [10, 10, 10], reason: { repMin: 8 } })
  })
  it('zelf ingevuld gewicht geldt tot er een nieuwer resultaat is', () => {
    const prefs = { startWeight: 80, startAt: NOW - 5 * DAY_MS }
    expect(advise(squat, config, step, [], NOW, prefs)).toMatchObject({ kind: 'start', weight: 80, reps: [10, 10, 10], reason: { code: 'eigen-gewicht' } })
    expect(advise(squat, config, step, [session(9, 60, [10, 10, 10])], NOW, prefs)).toMatchObject({ weight: 80 })
    expect(advise(squat, config, step, [session(9, 60, [10, 10, 10]), session(2, 80, [10, 10, 10])], NOW, prefs)).toMatchObject({ kind: 'omhoog', weight: 82.5 })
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
  it('nieuw plan bewaart gewichten en laat oude afwijkingen vervallen', async () => {
    const repo = createRepository(new SportControlDB('eigen-2'))
    const act = createActions(repo, () => NOW)
    await act.saveProfileAndRebuild(profile())
    await act.updatePrefs('bankdrukken', { sets: 6, restSec: 90 })
    await act.savePlan(own({ goals: { borst: { sets: 4, repMin: 8, repMax: 8 } } }), { bankdrukken: 70 })
    const entry = (await act.startWorkout('eigen-0')).entries.find((e) => e.exerciseId === 'bankdrukken')!
    expect(entry.config).toMatchObject({ sets: 4, repMin: 8, repMax: 8, restSec: 90 })
    expect(entry.advice).toMatchObject({ weight: 70, reps: [8, 8, 8, 8] })
  })
  const old = { borst: 2, rug: 2, schouders: 2, biceps: 2, triceps: 2, quadriceps: 2, hamstrings: 2, billen: 1, kuiten: 1, buik: 2 }
  it('versie 2: één bereik wordt een doel per spiergroep', () => {
    const { goals: _g, ...v2 } = profile()
    const next = mergeProfile(upgradeProfile({ ...v2, perMuscle: old, dayMuscles: null, repRange: { min: 8, max: 12 } }))
    expect(next).not.toHaveProperty('repRange')
    expect(Object.keys(next.goals).sort()).toEqual(MUSCLES.filter((m) => m !== 'billen').sort())
    expect(next.goals.benen).toEqual({ sets: 3, repMin: 8, repMax: 12 })
  })
  it('versie 3: losse beenspieren worden benen, met evenveel oefeningen', () => {
    const next = mergeProfile({ ...profile(), perMuscle: old, goals: { kuiten: { sets: 4 }, borst: { sets: 5 } }, dayMuscles: { 0: ['quadriceps', 'billen', 'buik'], 2: ['borst', 'kuiten'] } })
    expect(next.dayMuscles).toEqual({ 0: ['benen', 'buik'], 2: ['borst', 'benen'] })
    expect(next.goals).toEqual({ borst: { sets: 5 }, benen: { sets: 4 } })
    expect(Object.keys(next.perMuscle).sort()).toEqual(MUSCLES.filter((m) => m !== 'billen').sort())
    expect(next.perMuscle.benen).toBe(3)
  })
  it('versie 1 wordt bijgewerkt, in de database en in een back-up', async () => {
    const act = createActions(createRepository(new SportControlDB('eigen-3')), () => NOW)
    await act.saveProfileAndRebuild(profile())
    await act.startWorkout('fullbody-a')
    const backup = await createRepository(new SportControlDB('eigen-3')).exportAll()
    const { dayMuscles: _a, goals: _b, ...base } = profile()
    const v1 = { ...base, perMuscle: { ...old, quadriceps: 1, hamstrings: 1 } }
    const program = { ...backup.data.program[0]!, days: backup.data.program[0]!.days.map((d) => ({ ...d, muscles: ['quadriceps', 'borst', 'kuiten'], exercises: d.exercises.map((e) => ({ ...e, muscle: e.muscle === 'benen' ? 'billen' : e.muscle })) })) }
    const sessions = backup.data.sessions.map((s) => ({ ...s, entries: s.entries.map((e) => ({ ...e, muscle: e.muscle === 'benen' ? 'billen' : e.muscle })) }))
    // Oude schema's hadden de spiergroepen door elkaar.
    program.days[0]!.exercises = mix(program.days[0]!.exercises)
    const legacy = new Dexie('oud')
    legacy.version(1).stores({ profile: 'id', program: 'id', prefs: 'exerciseId', sessions: 'id, startedAt', sets: 'id, sessionId, exerciseId, doneAt' })
    await legacy.table('profile').put(v1); await legacy.table('program').put(program); await legacy.table('sessions').bulkPut(sessions)
    legacy.close()
    const fromDb = (await createRepository(new SportControlDB('oud')).exportAll()).data
    const parsed = parseBackup(JSON.stringify({ ...backup, schemaVersion: 1, data: { ...backup.data, profile: [v1], program: [program], sessions } }))
    expect(parsed.schemaVersion).toBe(6)
    for (const data of [fromDb, parsed.data]) {
      expect(data.profile[0]).toEqual({ ...profile(), perMuscle: { borst: 2, rug: 2, schouders: 2, biceps: 2, triceps: 2, buik: 2, benen: 1, billen: 1 } })
      expect(data.program[0]!.days[0]!.muscles).toEqual(['benen', 'borst'])
      const [first, ...others] = data.program[0]!.days
      const muscles = first!.exercises.map((e) => e.muscle)
      expect(muscles).toEqual([...new Set(muscles)].flatMap((m) => muscles.filter((x) => x === m)))
      expect(first!.exercises.map((e) => e.uid).sort()).toEqual(backup.data.program[0]!.days[0]!.exercises.map((e) => e.uid).sort())
      const byUid = (d: { exercises: { uid: string }[] }) => [...d.exercises].sort((x, y) => x.uid.localeCompare(y.uid))
      expect(others.map(byUid)).toEqual(backup.data.program[0]!.days.slice(1).map(byUid))
      expect(data.sessions).toEqual(backup.data.sessions)
    }
  })
  it('versie 5: billen worden een eigen groep en geen enkele oefening verdwijnt', async () => {
    const p5 = own({ perMuscle: { ...allMuscles(2), benen: 4 }, goals: { benen: { sets: 4, repMin: 8, repMax: 8 } } })
    delete (p5.perMuscle as Partial<Profile['perMuscle']>).billen
    const base = make(p5)
    const leg = (exerciseId: string, i: number) => ({ uid: `eigen-2:benen:${i}`, exerciseId, muscle: 'benen' as const, role: 'aanvullend' as const })
    const program = { ...base, days: base.days.map((d) => (d.id === 'eigen-2' ? { ...d, exercises: [...['squat', 'hip-thrust', 'leg-extension', 'kabel-kickback'].map(leg), ...d.exercises.filter((e) => e.muscle === 'buik')] } : d)) }
    const next = splitGlutes(p5, program)
    const day = next.program!.days.find((d) => d.id === 'eigen-2')!
    expect(day.muscles).toEqual(['benen', 'billen', 'buik'])
    expect(day.exercises.map((e) => e.uid).sort()).toEqual(program.days.find((d) => d.id === 'eigen-2')!.exercises.map((e) => e.uid).sort())
    expect(day.exercises.filter((e) => e.muscle === 'billen').map((e) => e.exerciseId)).toEqual(['hip-thrust', 'kabel-kickback'])
    expect(next.program!.days.filter((d) => d.id !== 'eigen-2')).toEqual(program.days.filter((d) => d.id !== 'eigen-2'))
    expect(next.profile.dayMuscles).toEqual({ ...p5.dayMuscles, 2: ['benen', 'billen', 'buik'] })
    expect(next.profile.perMuscle).toMatchObject({ benen: 2, billen: 2, borst: 2 })
    expect(next.profile.goals.billen).toEqual({ sets: 4, repMin: 8, repMax: 8 })
    // Ook echt via de database.
    const old = new Dexie('oud-5')
    old.version(5).stores({ profile: 'id', program: 'id', prefs: 'exerciseId', sessions: 'id, startedAt', sets: 'id, sessionId, exerciseId, doneAt' })
    await old.table('profile').put(p5); await old.table('program').put(program)
    old.close()
    const { data } = await createRepository(new SportControlDB('oud-5')).exportAll()
    expect(data.profile[0]).toEqual(next.profile)
    expect(data.program[0]).toEqual(next.program)
  })
  it('billen zijn los te kiezen, met alleen biloefeningen', () => {
    const day = make(own({ dayMuscles: { 0: ['billen'], 2: ['benen'], 4: ['borst', 'billen'] }, perMuscle: allMuscles(4) })).days
    expect(day[0]!.exercises).toHaveLength(4)
    expect(day[0]!.exercises.every((e) => getExercise(e.exerciseId).primary === 'billen')).toBe(true)
    expect(day[1]!.exercises.some((e) => getExercise(e.exerciseId).primary === 'billen')).toBe(false)
    expect(t.dayName(day[2]!)).toBe('Borst en billen')
  })
})
