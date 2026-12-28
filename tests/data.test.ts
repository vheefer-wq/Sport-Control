import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createActions, exportCsv, type Actions } from '../src/data/actions.ts'
import { SportControlDB } from '../src/data/db.ts'
import { BackupError, createRepository, parseBackup, type Repository } from '../src/data/repo.ts'
import { DAY_MS } from '../src/engine/dates.ts'
import { NOW, profile } from './helpers.ts'

let repo: Repository
let act: Actions
let clock = NOW
let n = 0

beforeEach(async () => {
  clock = NOW
  repo = createRepository(new SportControlDB(`test-${++n}`))
  act = createActions(repo, () => (clock += 1000))
  await act.saveProfileAndRebuild(profile())
})

async function train(dayId: string, reps = 10, weight = 60) {
  const s = await act.startWorkout(dayId)
  for (const e of s.entries) for (let i = 0; i < e.config.sets; i++) await act.completeSet(s.id, { entryUid: e.uid, weight, reps, kind: 'werk', expectedIndex: i })
  await act.finishWorkout(s.id)
  return s
}

describe('opslag', () => {
  it('dubbel tikken levert één set op', async () => {
    const s = await act.startWorkout('fullbody-a')
    const input = { entryUid: s.entries[0]!.uid, weight: 60, reps: 8, kind: 'werk' as const, expectedIndex: 0 }
    const results = await Promise.all([act.completeSet(s.id, input), act.completeSet(s.id, input)])
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(await repo.listSets({ sessionId: s.id })).toHaveLength(1)
  })

  it('een tweede start hervat de lopende training', async () => {
    const a = await act.startWorkout('fullbody-a')
    expect((await act.startWorkout('fullbody-b')).id).toBe(a.id)
  })

  it('afronden schuift de rij door en geeft advies op basis van echte sets', async () => {
    await train('fullbody-a')
    expect((await repo.getProgram())!.queue).toEqual(['fullbody-b', 'fullbody-c', 'fullbody-a'])
    expect(await act.adviceFor('squat')).toMatchObject({ kind: 'omhoog', weight: 62.5 })
  })

  it('een vergeten training telt niet als urenlange training', async () => {
    const s = await act.startWorkout('fullbody-a')
    await act.completeSet(s.id, { entryUid: s.entries[0]!.uid, weight: 60, reps: 8, kind: 'werk', expectedIndex: 0 })
    clock += DAY_MS
    await act.finishWorkout(s.id)
    const done = (await repo.getSession(s.id))!
    expect(done.finishedAt! - done.startedAt).toBeLessThan(5 * 60_000)
  })

  it('hele oefening in één keer: start de training, alle sets, en dubbel tikken telt niet', async () => {
    const day = (await repo.getProgram())!.days.find((d) => d.id === 'fullbody-a')!
    const uid = day.exercises[1]!.uid
    const input = [{ weight: 42.5, reps: 9 }, { weight: 45, reps: 8 }, { weight: 45.5, reps: 6 }]
    const [first, second] = [await act.completeExercise(day.id, uid, input), await act.completeExercise(day.id, uid, input)]
    expect(second).toBeNull()
    const entry = first!.session.entries.find((e) => e.plannedUid === uid)!
    expect(entry.status).toBe('klaar')
    expect(first!.session.currentUid).toBe(first!.session.entries[0]!.uid)
    expect((await repo.listSets({ sessionId: first!.session.id })).map((s) => [s.weight, s.reps])).toEqual([[42.5, 9], [45, 8], [45.5, 6]])
  })

  it('ongedaan maken zet dezelfde set met dezelfde waarden terug', async () => {
    const s = await act.startWorkout('fullbody-a')
    await act.completeSet(s.id, { entryUid: s.entries[0]!.uid, weight: 61, reps: 7, kind: 'werk', expectedIndex: 0 })
    await act.removeSet((await repo.listSets({ sessionId: s.id }))[0]!)
    expect((await repo.getSession(s.id))!).toMatchObject({ currentUid: s.entries[0]!.uid, restEndsAt: null })
    expect((await repo.getSession(s.id))!.entries[0]!.draft).toEqual({ weight: 61, reps: 7 })
  })
})

describe('vervangen', () => {
  it('alleen vandaag verdwijnt na de training', async () => {
    const uid = (await repo.getProgram())!.days[0]!.exercises[1]!.uid
    const original = (await repo.getProgram())!.days[0]!.exercises[1]!.exerciseId
    await act.replaceInDay('fullbody-a', uid, 'chest-press', 'vandaag')
    const s = await train('fullbody-a')
    expect(s.entries[1]!.exerciseId).toBe('chest-press')
    const after = (await repo.getProgram())!.days[0]!.exercises[1]!
    expect(after).toMatchObject({ exerciseId: original })
    expect(after.onceId).toBeUndefined()
  })
  it('één tik vervangt alleen op die dag en is terug te draaien', async () => {
    const before = (await repo.getProgram())!
    const old = before.days[0]!.exercises[1]!
    expect(await act.swapInDay('fullbody-a', old.uid)).toEqual(old)
    const after = (await repo.getProgram())!
    expect(after.days[0]!.exercises[1]!.exerciseId).not.toBe(old.exerciseId)
    expect(after.days[0]!.exercises[1]!.uid).toBe(old.uid)
    expect(after.days.slice(1)).toEqual(before.days.slice(1))
    await act.undoSwap('fullbody-a', old)
    expect((await repo.getProgram())!.days).toEqual(before.days)
  })
  it('altijd geldt ook na opnieuw opbouwen, en terugzetten werkt', async () => {
    await act.excludeExercise('bankdrukken', 'chest-press')
    const all = async () => (await repo.getProgram())!.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))
    expect(await all()).not.toContain('bankdrukken')
    await act.saveProfileAndRebuild(profile())
    expect(await all()).not.toContain('bankdrukken')
    await act.restoreExercise('bankdrukken')
    expect(await repo.listPrefs()).toEqual([])
  })
  it('halverwege vervangen bewaart gedane sets', async () => {
    const s = await act.startWorkout('fullbody-a')
    const uid = s.entries[0]!.uid
    await act.completeSet(s.id, { entryUid: uid, weight: 60, reps: 8, kind: 'werk', expectedIndex: 0 })
    await act.replaceInSession(s.id, uid, 'smith-squat', 'vandaag')
    const next = (await repo.getSession(s.id))!
    expect(next.entries[0]!.status).toBe('overgeslagen')
    expect(next.currentUid).toBe(next.entries[1]!.uid)
    expect(await repo.listSets({ sessionId: s.id })).toHaveLength(1)
  })
})

describe('back-up', () => {
  it('export, wissen en import geeft exact dezelfde data', async () => {
    await train('fullbody-a')
    await train('fullbody-b', 7, 42.5)
    await act.updatePrefs('squat', { sets: 4 })
    const before = await repo.exportAll()
    const text = JSON.stringify(before)
    await repo.wipe()
    expect((await repo.exportAll()).data).toEqual({ profile: [], program: [], prefs: [], sessions: [], sets: [] })
    await repo.importAll(parseBackup(text))
    expect((await repo.exportAll()).data).toEqual(before.data)
  })
  it('weigert ongeldige en nieuwere bestanden', async () => {
    expect(() => parseBackup('nee')).toThrow(BackupError)
    expect(() => parseBackup('{"app":"iets anders"}')).toThrow('ongeldig')
    const b = await repo.exportAll()
    expect(() => parseBackup(JSON.stringify({ ...b, schemaVersion: 99 }))).toThrow('nieuwer')
    expect(() => parseBackup(JSON.stringify({ ...b, data: { ...b.data, sets: [{ id: 'x' }] } }))).toThrow('ongeldig')
  })
  it('CSV gebruikt puntkomma en decimale komma', async () => {
    await train('fullbody-a', 10, 62.5)
    const lines = (await exportCsv(repo)).trim().split('\r\n')
    expect(lines[0]).toContain('datum;training;oefening')
    expect(lines[1]).toContain('Squat;Benen;werkset;1;62,5;kg totaal;10')
  })
})
