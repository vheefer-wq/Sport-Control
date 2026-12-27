import Dexie, { type EntityTable } from 'dexie'
import { MUSCLES } from '../engine/types.ts'
import type { ExercisePrefs, Profile, Program, Session, SetLog } from '../engine/types.ts'

/** Verhoog bij elke schemawijziging, voeg hieronder een version(n).upgrade toe en een stap in migrateBackup. */
export const SCHEMA_VERSION = 3

type OldProfile = Omit<Profile, 'goals' | 'dayMuscles'> & Partial<Profile> & { repRange?: { min: number; max: number } | null }

/** Van versie 1 of 2 naar 3. Eén herhalingsbereik voor alles wordt een doel per spiergroep. */
export function upgradeProfile({ repRange, ...p }: OldProfile): Profile {
  const goals = repRange ? Object.fromEntries(MUSCLES.map((m) => [m, { sets: p.sets, repMin: repRange.min, repMax: repRange.max }])) : {}
  return { ...p, dayMuscles: p.dayMuscles ?? null, goals: p.goals ?? goals }
}

export class SportControlDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  program!: EntityTable<Program, 'id'>
  prefs!: EntityTable<ExercisePrefs, 'exerciseId'>
  sessions!: EntityTable<Session, 'id'>
  sets!: EntityTable<SetLog, 'id'>

  constructor(name = 'sport-control') {
    super(name)
    this.version(1).stores({
      profile: 'id',
      program: 'id',
      prefs: 'exerciseId',
      sessions: 'id, startedAt',
      sets: 'id, sessionId, exerciseId, doneAt',
    })
    // 2: spiergroepen per dag en een herhalingsbereik. 3: sets en herhalingen per spiergroep, zelf ingevulde gewichten.
    this.version(2).stores({})
    this.version(3).stores({}).upgrade((tx) => tx.table('profile').toCollection().modify((p, ref) => { ref.value = upgradeProfile(p) }))
  }
}
