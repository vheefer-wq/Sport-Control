import { describe, expect, it } from 'vitest'
import { getExercise } from '../src/data/exercises.ts'
import { afterSet, currentTarget, groupByMuscle, moveInGroups, moveItem, nextOpen, recheckEntry, restRemaining } from '../src/engine/session.ts'
import { growthOf, mainInsight, newRecord, plannedWeeklySets, sessionVolume, setsPerMuscle, toExerciseSessions, trainingsPerWeek } from '../src/engine/stats.ts'
import type { Session, SessionEntry, SetLog } from '../src/engine/types.ts'
import { NOW, session as past } from './helpers.ts'

const entry = (uid: string, exerciseId = 'bankdrukken'): SessionEntry => ({
  uid, plannedUid: null, exerciseId, muscle: 'borst', config: { sets: 2, repMin: 6, repMax: 10, restSec: 150 },
  advice: { kind: 'gelijk', weight: 60, reps: [9, 8], reason: { code: 'eerste-keer' } }, status: 'open', light: false, draft: null, recordShown: false,
})
const make = (): Session => ({ id: 's', dayId: 'a', dayKind: 'push', dayVariant: null, startedAt: NOW, finishedAt: null, entries: [entry('1'), entry('2', 'squat')], currentUid: '1', restEndsAt: null, restTotal: 0 })
let n = 0
const set = (uid: string, weight: number, reps: number, kind: SetLog['kind'] = 'werk', exerciseId = 'bankdrukken'): SetLog => ({ id: String(++n), sessionId: 's', entryUid: uid, exerciseId, kind, weight, reps, doneAt: NOW + n })

describe('training', () => {
  it('zet na elke set de volgende klaar en schuift door na de laatste', () => {
    let s = make()
    const sets = [set('1', 60, 9)]
    s = afterSet(s, sets[0]!, sets, NOW)
    expect(s).toMatchObject({ currentUid: '1', restEndsAt: NOW + 150_000 })
    expect(currentTarget(s.entries[0]!, sets)).toEqual({ index: 1, weight: 60, reps: 8 })
    sets.push(set('1', 60, 8))
    s = afterSet(s, sets[1]!, sets, NOW)
    expect(s.currentUid).toBe('2')
    expect(s.entries[0]!.status).toBe('klaar')
    sets.push(set('2', 80, 8), set('2', 80, 8))
    s = afterSet(s, sets[3]!, sets, NOW)
    expect(s).toMatchObject({ currentUid: null, restEndsAt: null })
  })
  it('neemt een aangepast gewicht mee naar de volgende set', () => {
    expect(currentTarget(entry('1'), [set('1', 65, 8)])).toMatchObject({ weight: 65, reps: 8 })
  })
  it('opwarmsets tellen niet als werkset', () => {
    const sets = [set('1', 20, 10, 'opwarm')]
    expect(currentTarget(entry('1'), sets)).toMatchObject({ index: 0, weight: 60 })
    expect(afterSet(make(), sets[0]!, sets, NOW)).toMatchObject({ currentUid: '1', restTotal: 60 })
  })
  it('een verwijderde set opent de oefening weer', () => {
    const s = { ...make(), currentUid: '2' }
    s.entries[0]!.status = 'klaar'
    expect(recheckEntry(s, '1', [set('1', 60, 9)])).toMatchObject({ currentUid: '1' })
  })
  it('komt terug bij een oefening die eerder is overgeslagen in volgorde', () => {
    const e = make().entries
    e[1]!.status = 'klaar'
    expect(nextOpen(e, '2')).toBe('1')
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })
  it('volgorde binnen een spiergroep, of de hele groep', () => {
    const x = (id: string, muscle: 'borst' | 'triceps') => ({ id, muscle })
    const list = groupByMuscle([x('b1', 'borst'), x('t1', 'triceps'), x('b2', 'borst'), x('t2', 'triceps')])
    const ids = (l: typeof list) => l.map((i) => i.id).join(' ')
    expect(ids(list)).toBe('b1 b2 t1 t2')
    expect(ids(moveInGroups(list, 1, -1))).toBe('b2 b1 t1 t2')
    expect(ids(moveInGroups(list, 2, -1))).toBe('t1 t2 b1 b2')
    expect(ids(moveInGroups(list, 1, 1))).toBe('t1 t2 b1 b2')
    expect(moveInGroups(list, 0, -1)).toBe(list)
  })
  it('rust komt uit het eindtijdstip', () => {
    expect(restRemaining(NOW + 90_000, NOW + 30_500)).toBe(60)
    expect(restRemaining(NOW, NOW + 999_999)).toBe(0)
  })
})

describe('cijfers', () => {
  const bench = getExercise('bankdrukken')
  it('records: gewicht, geschat 1RM en herhalingen, nooit bij de eerste training', () => {
    expect(newRecord(bench, [], set('1', 60, 8))).toBeNull()
    expect(newRecord(bench, [set('1', 60, 8)], set('1', 62.5, 6))).toBe('gewicht')
    expect(newRecord(bench, [set('1', 60, 8)], set('1', 60, 9))).toBe('1rm')
    expect(newRecord(bench, [set('1', 60, 8)], set('1', 60, 8))).toBeNull()
    expect(newRecord(bench, [set('1', 60, 8)], set('1', 80, 5, 'opwarm'))).toBeNull()
    expect(newRecord(getExercise('opdrukken'), [set('1', 0, 12)], set('1', 0, 13))).toBe('herhalingen')
  })
  it('opwarmsets tellen niet in volume of historie', () => {
    const sets = [set('1', 20, 10, 'opwarm'), set('1', 60, 10)]
    expect(sessionVolume(sets, getExercise)).toBe(600)
    expect(toExerciseSessions(sets, [make()])[0]!.sets).toEqual([{ weight: 60, reps: 10 }])
  })
  it('sets per spier: primair heel, secundair half', () => {
    expect(setsPerMuscle([{ exercise: bench, sets: 3 }])).toMatchObject({ borst: 3, triceps: 1.5, schouders: 1.5, rug: 0 })
  })
  it('rekent weeksets om naar het aantal sportdagen', () => {
    const p = { days: [{ id: 'a', kind: 'fullbody' as const, variant: 'A', muscles: [], shortages: [], exercises: [{ uid: '1', exerciseId: 'bankdrukken', muscle: 'borst' as const, role: 'hoofd' as const }] }] }
    expect(plannedWeeklySets(p, 3, getExercise, () => 3).borst).toBe(9)
  })
  it('hoofdinzicht komt alleen uit genoeg echte data', () => {
    const weeks = [42, 28, 14, 0]
    const history = weeks.map((d, i) => past(d, 60 + i * 2.5, [8, 8, 8]))
    expect(mainInsight([{ exercise: bench, history }], 4)).toEqual({ type: 'gewicht', exerciseId: 'bankdrukken', delta: 7.5, weeks: 6 })
    expect(mainInsight([{ exercise: bench, history: history.slice(2) }], 2)).toEqual({ type: 'te-weinig', sessions: 2 })
    expect(mainInsight([{ exercise: bench, history: weeks.map((d) => past(d, 60, [8, 8, 8])) }], 4)).toMatchObject({ type: 'gelijk', weight: 60 })
  })
  it('groei per oefening: eerste tegen laatste training', () => {
    const history = [28, 14, 0].map((d, i) => past(d, 60 + i * 2.5, [8, 8, 8]))
    expect(growthOf(bench, history)).toMatchObject({ unit: 'gewicht', from: 60, to: 65, delta: 5, percent: 8, times: 3 })
    expect(growthOf(bench, [...history, { ...past(0, 50, [8]), light: true }])).toMatchObject({ to: 65 })
    expect(growthOf(bench, [])).toBeNull()
    expect(growthOf(getExercise('plank'), [past(7, 0, [30, 25]), past(0, 0, [40, 30])])).toMatchObject({ unit: 'aantal', delta: 10 })
  })
  it('telt trainingen per week vanaf maandag', () => {
    const at = (d: number) => ({ startedAt: new Date(2026, 5, d, 18).getTime(), finishedAt: 1 })
    expect(trainingsPerWeek([at(14), at(15), at(21)], '2026-06-10', '2026-06-21')).toEqual([{ week: '2026-06-08', count: 1 }, { week: '2026-06-15', count: 2 }])
  })
})
