import Dexie, { type EntityTable } from 'dexie'
import type { ExercisePrefs, Profile, Program, Session, SetLog } from '../engine/types.ts'

/** Verhoog bij elke schemawijziging, voeg hieronder een version(n).upgrade toe en een stap in migrateBackup. */
export const SCHEMA_VERSION = 1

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
  }
}
