import { describe, expect, it } from 'vitest'
import { DEFAULT_STEPS } from '../src/data/equipment.ts'
import { getExercise } from '../src/data/exercises.ts'
import { estimate1RM, loadFor, nextDown, nextUp, roundToExisting, tenPercentLower, volumeOf } from '../src/engine/weights.ts'

const bar = DEFAULT_STEPS.halterstang

describe('afronden op bestaand gewicht', () => {
  it('blijft op het raster', () => {
    expect(roundToExisting(61.3, bar)).toBe(62.5)
    expect(roundToExisting(12, bar)).toBe(20)
    expect(roundToExisting(17, DEFAULT_STEPS.dumbbells)).toBe(18)
    expect(roundToExisting(9, DEFAULT_STEPS.banden)).toBe(5)
  })
  it('stap omhoog en omlaag vanaf elk gewicht', () => {
    expect(nextUp(60, bar)).toBe(62.5)
    expect(nextUp(61, bar)).toBe(62.5)
    expect(nextDown(61, bar)).toBe(60)
    expect(nextDown(20, bar)).toBeNull()
    expect(nextUp(1.25 * 3 + 20, { step: 1.25, min: 20 })).toBe(25)
  })
  it('10% lager is altijd echt lichter en bestaat', () => {
    for (let w = 22.5; w <= 200; w += 2.5) {
      const lower = tenPercentLower(w, bar)!
      expect(lower).toBeLessThan(w)
      expect((lower - bar.min) % bar.step).toBe(0)
    }
    expect(tenPercentLower(4, DEFAULT_STEPS.dumbbells)).toBe(2)
  })
})

describe('volume en geschat 1RM', () => {
  it('telt per hand dubbel, totaal enkel', () => {
    expect(volumeOf(getExercise('bankdrukken-dumbbell'), 20, 10)).toBe(400)
    expect(volumeOf(getExercise('bankdrukken'), 60, 10)).toBe(600)
  })
  it('telt per kant dubbel', () => {
    expect(volumeOf(getExercise('dumbbell-row'), 30, 10)).toBe(600)
  })
  it('1RM alleen van 1 t/m 12 herhalingen', () => {
    const e = getExercise('bankdrukken')
    expect(estimate1RM(e, 60, 10)).toBeCloseTo(80)
    expect(estimate1RM(e, 60, 13)).toBeNull()
    expect(estimate1RM(e, 60, 0)).toBeNull()
    expect(estimate1RM(getExercise('opdrukken'), 10, 5)).toBeNull()
  })
  it('kiest kettlebellstappen als er geen dumbbells zijn', () => {
    expect(loadFor(getExercise('goblet-squat'), ['kettlebells'])).toBe('kettlebells')
    expect(loadFor(getExercise('goblet-squat'), ['kettlebells', 'dumbbells'])).toBe('dumbbells')
  })
})
