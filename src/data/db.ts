import Dexie, { type EntityTable } from 'dexie'
import type { ExercisePrefs, Profile, Program, Session, SetLog } from '../engine/types.ts'
import { groupProgram, mergeProfile, mergeProgram, mergeSession, splitGlutes, splitGlutesSession, upgradeProfile } from './migrate.ts'

/** Verhoog bij elke schemawijziging, voeg hieronder een version(n).upgrade toe en een stap in migrateBackup. */
export const SCHEMA_VERSION = 6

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
    // 4: zeven spiergroepen; quadriceps, hamstrings, billen en kuiten zijn samen benen.
    this.version(4).stores({}).upgrade(async (tx) => {
      await tx.table('profile').toCollection().modify((p, ref) => { ref.value = mergeProfile(p) })
      await tx.table('program').toCollection().modify((p, ref) => { ref.value = mergeProgram(p) })
      await tx.table('sessions').toCollection().modify((s, ref) => { ref.value = mergeSession(s) })
    })
    // 5: oefeningen per spiergroep bij elkaar.
    this.version(5).stores({}).upgrade((tx) => tx.table('program').toCollection().modify((p, ref) => { ref.value = groupProgram(p) }))
    // 6: billen zijn een eigen spiergroep.
    this.version(6).stores({}).upgrade(async (tx) => {
      const profile = (await tx.table('profile').toArray())[0] as Profile | undefined
      if (profile) {
        const next = splitGlutes(profile, (await tx.table('program').toArray())[0] as Program | undefined)
        await tx.table('profile').put(next.profile)
        if (next.program) await tx.table('program').put(next.program)
      }
      await tx.table('sessions').toCollection().modify((s, ref) => { ref.value = splitGlutesSession(s) })
    })
  }
}
