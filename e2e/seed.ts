import 'fake-indexeddb/auto'
import { createActions } from '../src/data/actions.ts'
import { SportControlDB } from '../src/data/db.ts'
import { defaultProfile, withDefaults } from '../src/data/defaults.ts'
import { getExercise } from '../src/data/exercises.ts'
import { createRepository, type Backup } from '../src/data/repo.ts'
import { DAY_MS, toISO, weekdayOf } from '../src/engine/dates.ts'
import { roundToExisting } from '../src/engine/weights.ts'
import { MUSCLES, type Profile } from '../src/engine/types.ts'

const START: Record<string, number> = { halterstang: 50, 'ez-stang': 20, smith: 40, dumbbells: 14, kettlebells: 12, kabel: 20, machine: 40, lichaam: 0, banden: 2 }
let counter = 0

/** Zes keer exact hetzelfde resultaat, zodat elke oefening stilstaat. */
export async function standstill(end = Date.now()): Promise<Backup> {
  const repo = createRepository(new SportControlDB(`stil-${process.pid}-${++counter}`))
  let clock = end - 19 * DAY_MS
  const act = createActions(repo, () => (clock += 1000))
  await act.saveProfileAndRebuild({ ...defaultProfile(), trainingDays: [0, 1, 2, 3, 4, 5], perMuscle: { ...defaultProfile().perMuscle, buik: 2 } })
  for (let i = 0; i < 6; i++) {
    clock = end - (19 - i * 3) * DAY_MS
    const session = await act.startWorkout('benen-1')
    for (const e of session.entries) for (let n = 0; n < 3; n++) {
      const x = getExercise(e.exerciseId)
      await act.completeSet(session.id, { entryUid: e.uid, weight: e.advice.weight === 0 ? 0 : 60, reps: x.repMin + (x.metric === 'seconden' ? 5 : 1), kind: 'werk', expectedIndex: n })
    }
    await act.finishWorkout(session.id)
  }
  await act.promoteDay('benen-1')
  return repo.exportAll()
}

/** Zelf gekozen dagen met lange namen, een week geleden begonnen. */
export async function ownDays(end = Date.now()): Promise<Backup> {
  const repo = createRepository(new SportControlDB(`eigen-${process.pid}-${++counter}`))
  const act = createActions(repo, () => end - 8 * DAY_MS)
  await act.saveProfileAndRebuild({ ...defaultProfile(), trainingDays: [0, 1, 2, 3, 4, 5], goals: Object.fromEntries(MUSCLES.map((m) => [m, { sets: 3, repMin: 10, repMax: 10 }])),
    dayMuscles: { 0: ['borst', 'triceps'], 1: ['rug', 'biceps'], 2: ['quadriceps', 'hamstrings', 'billen'], 3: ['borst', 'schouders', 'triceps'], 4: ['rug', 'buik', 'quadriceps', 'kuiten', 'biceps'], 5: ['schouders', 'quadriceps', 'borst', 'buik'] } })
  return repo.exportAll()
}

/** Testprofiel: 8 weken trainen via de echte acties, met een nagebootste klok. Bestaat alleen hier. */
export async function eightWeeks(over: Partial<Profile> = {}, end = Date.now()): Promise<Backup> {
  const repo = createRepository(new SportControlDB(`seed-${process.pid}-${++counter}`))
  let clock = end - 56 * DAY_MS
  const act = createActions(repo, () => clock)
  const profile = withDefaults({ ...defaultProfile(), trainingDays: [0, 1, 3, 4], experience: 'gemiddeld', createdAt: clock, ...over }, { counts: false, duration: false })
  await act.saveProfileAndRebuild(profile)
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  for (let day = 0; day < 56; day++) {
    const date = new Date(end - (56 - day) * DAY_MS)
    date.setHours(18, 5, 0, 0)
    clock = date.getTime()
    // Af en toe een gemiste dag: de rij schuift dan door.
    if (!profile.trainingDays.includes(weekdayOf(toISO(clock))) || random() < 0.12) continue
    const session = await act.startWorkout((await repo.getProgram())!.queue[0]!)
    for (const entry of session.entries) {
      const e = getExercise(entry.exerciseId)
      const heavy = e.type === 'samengesteld' ? 1 : 0.5
      const weight = entry.advice.weight ?? roundToExisting(START[e.load]! * heavy, profile.loadSteps[e.load])
      for (let i = 0; i < entry.config.sets; i++) {
        clock += (45 + entry.config.restSec) * 1000
        const goal = entry.advice.reps[i]!
        const extra = random() < 0.75 ? Math.round(random() * 2) : -1
        await act.completeSet(session.id, { entryUid: entry.uid, weight, reps: Math.max(1, Math.min(entry.config.repMax + 1, goal + extra * (e.metric === 'seconden' ? 5 : 1))), kind: 'werk', expectedIndex: i })
      }
    }
    await act.finishWorkout(session.id)
  }
  return repo.exportAll()
}
