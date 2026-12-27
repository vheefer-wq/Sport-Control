import { muscleRuns } from '../src/engine/session.ts'
import { describe, expect, it } from 'vitest'
import { PRESETS } from '../src/data/equipment.ts'
import { EXERCISES, getExercise } from '../src/data/exercises.ts'
import { allMuscles, defaultCounts, defaultDuration, suggestFit, workoutMinutes } from '../src/engine/duration.ts'
import { alternatives, canDo, clashes, generateProgram, nextExercise } from '../src/engine/generator.ts'
import { configFor } from '../src/engine/progression.ts'
import { EQUIPMENT, groupOf, MUSCLES, type Equipment, type Experience, type ExercisePrefs, type Profile, type Program, type Weekday } from '../src/engine/types.ts'
import { profile } from './helpers.ts'

const days = (n: number) => Array.from({ length: n }, (_, i) => i as Weekday)
const make = (p: Profile, prefs: ExercisePrefs[] = [], extra: Partial<Parameters<typeof generateProgram>[0]> = {}) =>
  generateProgram({ library: EXERCISES, profile: p, prefs, blockStart: '2026-06-15', ...extra })
const longest = (p: Profile, prog = make(p)) =>
  Math.max(...prog.days.map((d) => workoutMinutes(d.exercises.map((x) => ({ exercise: getExercise(x.exerciseId), config: configFor(getExercise(x.exerciseId), p) })))))
const ids = (p: Program) => p.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))

describe('bibliotheek', () => {
  it('heeft minstens 80 unieke, volledige oefeningen', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(80)
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
    expect(new Set(EXERCISES.map((e) => e.name)).size).toBe(EXERCISES.length)
    for (const e of EXERCISES) {
      expect(e.cues.length).toBeGreaterThan(0)
      expect(e.cues.length).toBeLessThanOrEqual(3)
      expect(e.repMin).toBeLessThan(e.repMax)
      expect(e.secondary).not.toContain(e.primary)
    }
  })
  it.each(Object.entries(PRESETS))('dekt elke spiergroep voor preset %s', (_, equipment) => {
    for (const m of MUSCLES) {
      const patterns = new Set(EXERCISES.filter((e) => groupOf(e.primary) === m && canDo(e, equipment)).map((e) => e.pattern))
      expect(patterns.size, m).toBeGreaterThanOrEqual(2)
    }
  })
  it('zware oefeningen met een rek hebben een veiligheidspunt', () => {
    for (const e of EXERCISES.filter((x) => x.requires.some((g) => g.includes('squatrek')) && x.weightMode !== 'lichaam')) expect(e.safety, e.id).toBeTruthy()
  })
})

describe('schema', () => {
  it.each([[1, ['fullbody-a', 'fullbody-b', 'fullbody-c']], [3, ['fullbody-a', 'fullbody-b', 'fullbody-c']], [4, ['boven-1', 'onder-1', 'boven-2', 'onder-2']],
    [5, ['boven', 'onder', 'push', 'pull', 'benen']], [6, ['push-1', 'pull-1', 'benen-1', 'push-2', 'pull-2', 'benen-2']]])('%i sportdagen', (n, expected) => {
    expect(make(profile({ trainingDays: days(n) })).days.map((d) => d.id)).toEqual(expected)
  })

  it('gebruikt nooit een oefening zonder het juiste apparaat', () => {
    // Reproduceerbare willekeur over veel apparaatcombinaties.
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 300; i++) {
      const equipment = EQUIPMENT.filter(() => random() > 0.5) as Equipment[]
      const experience = (['beginner', 'gemiddeld', 'gevorderd'] as Experience[])[i % 3]!
      const p = profile({ equipment, experience, trainingDays: days(1 + (i % 6)), perMuscle: allMuscles(1 + (i % 4)) })
      for (const day of make(p).days) {
        const list = day.exercises.map((e) => getExercise(e.exerciseId))
        for (const e of list) expect(canDo(e, equipment), e.id).toBe(true)
        expect(new Set(list.map((e) => e.id)).size).toBe(list.length)
        // Twee keer dezelfde beweging mag alleen als er voor die spiergroep geen andere beweging over is.
        const patterns = new Set(list.map((e) => e.pattern))
        list.forEach((a, x) => list.slice(x + 1).filter((b) => b.pattern === a.pattern).forEach((b) => {
          const group = groupOf(b.primary)
          const left = EXERCISES.filter((e) => groupOf(e.primary) === group && canDo(e, equipment) && ![...patterns].some((q) => clashes(q, e.pattern)))
          expect(left.map((e) => e.id), `${a.id} en ${b.id}`).toEqual([])
        }))
        // Wat niet lukt, wordt gemeld in plaats van stilletjes weggelaten.
        for (const m of day.muscles) {
          const found = day.exercises.filter((e) => e.muscle === m).length
          const short = day.shortages.find((s) => s.muscle === m)
          expect(found + (short ? short.wanted - short.found : 0)).toBe(p.perMuscle[m])
        }
      }
    }
  })

  it('zet oefeningen per spiergroep bij elkaar, met buik achteraan en samengesteld eerst', () => {
    for (const day of make(profile({ trainingDays: days(4), perMuscle: allMuscles(2) })).days) {
      const runs = muscleRuns(day.exercises)
      expect(runs.map((r) => r.muscle).sort()).toEqual([...day.muscles].sort())
      if (day.muscles.includes('buik')) expect(runs.at(-1)!.muscle).toBe('buik')
      for (const run of runs) {
        const rank = run.items.map((x) => getExercise(x.exerciseId)).map((e) => (e.primary === 'kuiten' ? 2 : e.type === 'isolatie' ? 1 : 0))
        expect(rank).toEqual([...rank].sort())
      }
    }
  })

  it('benen: elke training voor- en achterkant, bij 5 oefeningen ook kuiten en billen in de week', () => {
    for (const equipment of [PRESETS.sportschool, PRESETS.dumbbells]) {
      const parts = make(profile({ equipment, trainingDays: days(4), perMuscle: { ...allMuscles(1), benen: 5 } })).days.filter((d) => d.muscles.includes('benen'))
        .map((d) => new Set(d.exercises.map((e) => getExercise(e.exerciseId).primary)))
      for (const p of parts) expect([...p]).toEqual(expect.arrayContaining(['quadriceps', 'hamstrings']))
      expect([...new Set(parts.flatMap((p) => [...p]))]).toEqual(expect.arrayContaining(['quadriceps', 'hamstrings', 'billen', 'kuiten']))
    }
  })

  it('kiest voor borst een horizontale en een schuine druk', () => {
    const chest = make(profile({ trainingDays: days(4), perMuscle: allMuscles(2) })).days[0]!.exercises.filter((e) => e.muscle === 'borst')
    expect(chest.map((e) => getExercise(e.exerciseId).pattern)).toEqual(['horizontale-druk', 'schuine-druk'])
  })

  it('wisselt aanvullende oefeningen af tussen A en B', () => {
    const [a, b] = make(profile({ perMuscle: allMuscles(2) })).days
    const extra = (d: typeof a) => d!.exercises.filter((e) => e.role === 'aanvullend').map((e) => e.exerciseId)
    expect(extra(a).filter((id) => extra(b).includes(id)).length).toBeLessThanOrEqual(2)
    expect(extra(a)).not.toEqual(extra(b))
  })

  it('houdt hoofdoefeningen vast binnen een blok en vernieuwt daarna', () => {
    const p = profile()
    const first = make(p)
    const mains = (x: Program) => x.days.map((d) => d.exercises.filter((e) => e.role === 'hoofd').map((e) => e.exerciseId))
    expect(mains(make({ ...p, perMuscle: allMuscles(2) }, [], { previous: first }))).toEqual(expect.arrayContaining(mains(first).map((m) => expect.arrayContaining(m))))
    expect(mains(make(p, [], { block: 1 }))).not.toEqual(mains(first))
  })

  it('respecteert nooit meer tonen en altijd vervangen', () => {
    const p = profile()
    expect(ids(make(p))).toContain('bankdrukken')
    expect(ids(make(p, [{ exerciseId: 'bankdrukken', excluded: true }]))).not.toContain('bankdrukken')
    const swapped = ids(make(p, [{ exerciseId: 'bankdrukken', replacedBy: 'chest-press' }]))
    expect(swapped).toContain('chest-press')
    expect(swapped).not.toContain('bankdrukken')
  })
})

describe('vervangen', () => {
  it('geeft 3 uitvoerbare alternatieven, zelfde beweging eerst', () => {
    const alts = alternatives('bankdrukken', ['bankdrukken', 'squat'], EXERCISES, PRESETS.sportschool, [], 'gemiddeld')
    expect(alts).toHaveLength(3)
    expect(alts.every((e) => e.pattern === 'horizontale-druk' && e.primary === 'borst')).toBe(true)
  })
  it('stelt niets voor dat al in de training zit', () => {
    const alts = alternatives('schuin-dumbbell', ['schuin-dumbbell', 'bankdrukken-dumbbell'], EXERCISES, PRESETS.dumbbells, [], 'beginner')
    expect(alts.map((a) => a.id)).not.toContain('bankdrukken-dumbbell')
    expect(alts.every((e) => canDo(e, PRESETS.dumbbells))).toBe(true)
  })
})

describe('vervangen met één tik', () => {
  const next = (id: string, inDay: string[], equipment: Equipment[] = PRESETS.sportschool, prefs: ExercisePrefs[] = []) => nextExercise(id, inDay, EXERCISES, equipment, prefs, 'gemiddeld')
  it('doortikken laat elke mogelijkheid één keer zien en komt weer terug', () => {
    const seen = ['bankdrukken']
    for (let i = 0; i < 40; i++) { const e = next(seen.at(-1)!, ['roeien-halterstang'])!; if (e.id === seen[0]) break; seen.push(e.id) }
    expect(new Set(seen).size).toBe(seen.length)
    expect(seen.length).toBeGreaterThan(5)
    expect(next(seen.at(-1)!, ['roeien-halterstang'])!.id).toBe('bankdrukken')
    expect(getExercise(seen[1]!).pattern).toBe('horizontale-druk')
  })
  it('blijft bij de spiergroep en apparaten, nooit dubbel of verborgen', () => {
    for (const equipment of Object.values(PRESETS)) for (const day of make(profile({ equipment, trainingDays: days(4), perMuscle: allMuscles(2) })).days) {
      const list = day.exercises.map((x) => x.exerciseId)
      for (const id of list) {
        const e = next(id, list.filter((x) => x !== id), equipment)
        if (!e) continue
        expect(list).not.toContain(e.id)
        expect(groupOf(e.primary)).toBe(groupOf(getExercise(id).primary))
        expect(canDo(e, equipment)).toBe(true)
      }
    }
    const first = next('bankdrukken', [])!.id
    expect(next('bankdrukken', [], PRESETS.sportschool, [{ exerciseId: first, excluded: true }])!.id).not.toBe(first)
  })
})

describe('duur', () => {
  it.each(Object.entries(PRESETS))('standaardkeuzes passen altijd: %s', (_, equipment) => {
    for (const experience of ['beginner', 'gemiddeld', 'gevorderd'] as const) for (let n = 1; n <= 6; n++) {
      const p = profile({ equipment, experience, trainingDays: days(n), perMuscle: defaultCounts(n <= 3 ? 1 : 2) })
      expect(longest(p), `${n} dagen, ${experience}`).toBeLessThanOrEqual(defaultDuration(longest(p)))
    }
  })
  it('stelt één aanpassing voor die echt past', () => {
    for (let n = 1; n <= 6; n++) for (const count of [1, 2, 3, 4]) for (const maxMinutes of [45, 60, 75, 90] as const) {
      const p = profile({ trainingDays: days(n), perMuscle: allMuscles(count), maxMinutes })
      const measure = (perMuscle: Profile['perMuscle']) => longest({ ...p, perMuscle })
      const s = suggestFit(p, measure)
      if (measure(p.perMuscle) <= maxMinutes) { expect(s).toBeNull(); continue }
      expect(s, `${n} dagen, ${count}, ${maxMinutes}`).not.toBeNull()
      const limit = s!.type === 'duur' ? s!.to : s!.type === 'alles-en-duur' ? s!.duration : maxMinutes
      const next = s!.type === 'spiergroep' ? { ...p.perMuscle, [s!.muscle]: s!.to } : s!.type === 'duur' ? p.perMuscle : allMuscles(s!.to)
      expect(measure(next)).toBeLessThanOrEqual(limit)
    }
  })
})
