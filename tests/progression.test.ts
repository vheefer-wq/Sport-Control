import { describe, expect, it } from 'vitest'
import { DEFAULT_STEPS } from '../src/data/equipment.ts'
import { getExercise } from '../src/data/exercises.ts'
import { advise, configFor, sessionsWithoutProgress, workingWeight } from '../src/engine/progression.ts'
import type { ExerciseSession } from '../src/engine/types.ts'
import { NOW, profile, session } from './helpers.ts'

const run = (id: string, history: ExerciseSession[], prefs?: { stallResetAt?: number; lightUntil?: number }) => {
  const e = getExercise(id)
  return advise(e, configFor(e, profile()), DEFAULT_STEPS[e.load], history, NOW, prefs)
}

describe('eerste keer', () => {
  it('verzint geen startgewicht', () => {
    const a = run('bankdrukken', [])
    expect(a.kind).toBe('start')
    expect(a.weight).toBeNull()
    expect(a.reps).toHaveLength(3)
  })
  it('vraagt bij lichaamsgewicht geen gewicht', () => {
    expect(run('opdrukken', [])).toMatchObject({ kind: 'start', weight: 0, reps: [8, 8, 8] })
  })
})

describe('omhoog', () => {
  it('halterstang: kleinste stap erbij en terug naar de ondergrens', () => {
    expect(run('bankdrukken', [session(3, 60, [10, 10, 10])])).toEqual({
      kind: 'omhoog', weight: 62.5, reps: [6, 6, 6], reason: { code: 'omhoog', sets: 3, reps: 10, from: 60, to: 62.5 },
    })
  })
  it('dumbbells: 2 kg per hand', () => {
    expect(run('bankdrukken-dumbbell', [session(3, 20, [10, 10, 11])]).weight).toBe(22)
  })
  it('machine: 5 kg', () => {
    expect(run('leg-press', [session(3, 100, [10, 10, 10])]).weight).toBe(105)
  })
  it('niet als een set ontbreekt', () => {
    expect(run('bankdrukken', [session(3, 60, [10, 10])]).kind).toBe('gelijk')
  })
  it('niet als een set lichter was', () => {
    const s = session(3, 60, [10, 10, 10])
    s.sets[2]!.weight = 55
    expect(run('bankdrukken', [s])).toMatchObject({ kind: 'gelijk', weight: 60 })
  })
  it('rondt een niet-bestaand gewicht af naar boven op het raster', () => {
    expect(run('bankdrukken', [session(3, 61, [10, 10, 10])]).weight).toBe(62.5)
  })
})

describe('gelijk', () => {
  it('houdt het gewicht en mikt op precies 1 herhaling meer in totaal', () => {
    const a = run('bankdrukken', [session(3, 60, [10, 9, 8])])
    expect(a).toMatchObject({ kind: 'gelijk', weight: 60, reps: [10, 9, 9], reason: { code: 'gelijk', total: 27, target: 28 } })
  })
  it('één slechte training is nog geen reden om te zakken', () => {
    expect(run('bankdrukken', [session(6, 60, [8, 8, 8]), session(3, 60, [5, 5, 4])]).kind).toBe('gelijk')
  })
})

describe('omlaag', () => {
  it('na twee keer op rij de ondergrens missen in de meeste sets', () => {
    expect(run('bankdrukken', [session(6, 60, [6, 5, 5]), session(3, 60, [5, 5, 4])])).toMatchObject({
      kind: 'omlaag', weight: 55, reps: [6, 6, 6], reason: { code: 'omlaag', to: 55 },
    })
  })
  it('niet als de meeste sets wel lukten', () => {
    expect(run('bankdrukken', [session(6, 60, [6, 6, 5]), session(3, 60, [6, 6, 4])]).kind).not.toBe('omlaag')
  })
  it('gaat nooit onder het lichtste gewicht', () => {
    expect(run('bankdrukken', [session(6, 20, [4, 4, 4]), session(3, 20, [4, 4, 4])])).toMatchObject({ kind: 'omlaag', weight: 20, reason: { code: 'omlaag-minimum' } })
  })
})

describe('stilstand', () => {
  const flat = [15, 12, 9, 6, 3].map((d) => session(d, 60, [8, 8, 8]))
  it('na 4 trainingen op rij zonder verbetering', () => {
    expect(run('bankdrukken', flat)).toMatchObject({ kind: 'stilstand', weight: 60, reason: { sessions: 4 } })
    expect(run('bankdrukken', flat.slice(1)).kind).toBe('gelijk')
  })
  it('op en neer schommelen is geen verbetering', () => {
    const h = [session(15, 60, [8, 8, 8]), session(12, 60, [8, 8, 7]), session(9, 60, [8, 8, 8]), session(6, 60, [8, 7, 7]), session(3, 60, [8, 8, 7])]
    expect(run('bankdrukken', h).kind).toBe('stilstand')
  })
  it('een verbetering zet de teller terug', () => {
    expect(sessionsWithoutProgress([...flat, session(1, 60, [9, 8, 8])])).toBe(0)
  })
  it('een eerdere keuze zet de teller terug', () => {
    expect(run('bankdrukken', flat, { stallResetAt: NOW }).kind).toBe('gelijk')
  })
  it('na een gewichtsverlaging begint het tellen opnieuw', () => {
    expect(sessionsWithoutProgress([...flat, session(1, 55, [8, 8, 8])])).toBe(0)
  })
  it('lichtere week: ongeveer 10% lager en daarna terug naar het oude gewicht', () => {
    expect(run('bankdrukken', flat, { lightUntil: NOW + 1000, stallResetAt: NOW })).toMatchObject({ kind: 'licht', weight: 55 })
    const after = [...flat, session(1, 55, [10, 10, 10], { light: true })]
    expect(run('bankdrukken', after, { stallResetAt: NOW - 2 * 86_400_000 })).toMatchObject({ kind: 'gelijk', weight: 60 })
  })
})

describe('lange pauze', () => {
  it('vanaf 14 dagen ongeveer 10% lager, ook als er eigenlijk een stap omhoog kwam', () => {
    expect(run('bankdrukken', [session(14, 80, [10, 10, 10])])).toMatchObject({ kind: 'pauze', weight: 72.5, reason: { code: 'pauze', days: 14, to: 72.5 } })
  })
  it('na 13 dagen nog niet', () => {
    expect(run('bankdrukken', [session(13, 80, [10, 10, 10])]).kind).toBe('omhoog')
  })
})

describe('lichaamsgewicht en tijd', () => {
  it('bouwt op in herhalingen, ook boven de bovengrens', () => {
    expect(run('opdrukken', [session(3, 0, [20, 20, 20])])).toMatchObject({ kind: 'omhoog', weight: 0, reps: [21, 21, 21] })
    expect(run('opdrukken', [session(3, 0, [12, 10, 9])])).toMatchObject({ kind: 'gelijk', weight: 0, reps: [12, 10, 10] })
  })
  it('met extra gewicht gelden de gewone regels', () => {
    expect(run('optrekken', [session(3, 5, [10, 10, 10])])).toMatchObject({ kind: 'omhoog', weight: 7.5, reps: [5, 5, 5] })
  })
  it('lange pauze verlaagt herhalingen', () => {
    expect(run('opdrukken', [session(20, 0, [20, 20, 20])])).toMatchObject({ kind: 'pauze', weight: 0, reps: [18, 18, 18] })
  })
  it('planken gaat per 5 seconden', () => {
    expect(run('plank', [session(3, 0, [45, 40, 40])]).reps).toEqual([45, 45, 40])
  })
  it('banden gaan een sterkte omhoog, tot de zwaarste', () => {
    expect(run('band-row', [session(3, 2, [15, 15, 15])]).weight).toBe(3)
    expect(run('band-row', [session(3, 5, [15, 15, 15])])).toMatchObject({ weight: 5, reason: { code: 'maximum' } })
  })
})

it('werkgewicht is het meest gebruikte gewicht', () => {
  const s = session(1, 60, [8, 8, 8])
  s.sets[0]!.weight = 70
  expect(workingWeight(s)).toBe(60)
})

it('eigen instellingen per oefening gaan voor', () => {
  expect(configFor(getExercise('squat'), profile(), { exerciseId: 'squat', sets: 5, restSec: 180 })).toEqual({ sets: 5, repMin: 6, repMax: 10, restSec: 180 })
})
