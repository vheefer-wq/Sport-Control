import type { ExercisePrefs, Profile, Program, Session, SetLog } from '../engine/types.ts'
import { hasExercise } from './exercises.ts'
import { SCHEMA_VERSION, SportControlDB } from './db.ts'
import { groupProgram, mergeProfile, mergeProgram, mergeSession, splitGlutes, splitGlutesSession, upgradeProfile } from './migrate.ts'

export interface BackupData {
  profile: Profile[]
  program: Program[]
  prefs: ExercisePrefs[]
  sessions: Session[]
  sets: SetLog[]
}
export interface Backup { app: 'sport-control'; schemaVersion: number; exportedAt: string; data: BackupData }

/** De enige toegang tot opslag. Een versie met synchronisatie hoeft alleen dit contract na te komen. */
export interface Repository {
  getProfile(): Promise<Profile | null>
  saveProfile(profile: Profile): Promise<void>
  getProgram(): Promise<Program | null>
  saveProgram(program: Program): Promise<void>
  listPrefs(): Promise<ExercisePrefs[]>
  updatePrefs(exerciseId: string, patch: Partial<Omit<ExercisePrefs, 'exerciseId'>>): Promise<void>
  listSessions(): Promise<Session[]>
  getSession(id: string): Promise<Session | null>
  getActiveSession(): Promise<Session | null>
  saveSession(session: Session): Promise<void>
  deleteSession(id: string): Promise<void>
  listSets(filter?: { sessionId?: string; exerciseId?: string }): Promise<SetLog[]>
  saveSet(set: SetLog): Promise<void>
  deleteSet(id: string): Promise<void>
  /** Alles binnen `work` lukt samen of helemaal niet. */
  transaction<T>(work: () => Promise<T>): Promise<T>
  exportAll(): Promise<Backup>
  importAll(backup: Backup): Promise<void>
  wipe(): Promise<void>
}

export function createRepository(db: SportControlDB): Repository {
  const tables = [db.profile, db.program, db.prefs, db.sessions, db.sets]
  const transaction = <T>(work: () => Promise<T>): Promise<T> => db.transaction('rw', tables, work)
  const clearAll = async () => { for (const table of tables) await table.clear() }

  return {
    getProfile: async () => (await db.profile.get('profiel')) ?? null,
    saveProfile: async (profile) => { await db.profile.put(profile) },
    getProgram: async () => (await db.program.get('huidig')) ?? null,
    saveProgram: async (program) => { await db.program.put(program) },
    listPrefs: () => db.prefs.toArray(),
    updatePrefs: async (exerciseId, patch) => {
      const next = { ...(await db.prefs.get(exerciseId)), ...patch, exerciseId } as Record<string, unknown> & ExercisePrefs
      for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key]
      if (Object.keys(next).length === 1) await db.prefs.delete(exerciseId)
      else await db.prefs.put(next)
    },
    listSessions: () => db.sessions.orderBy('startedAt').toArray(),
    getSession: async (id) => (await db.sessions.get(id)) ?? null,
    getActiveSession: async () => (await db.sessions.filter((s) => s.finishedAt === null).first()) ?? null,
    saveSession: async (session) => { await db.sessions.put(session) },
    deleteSession: async (id) => {
      await db.sets.where('sessionId').equals(id).delete()
      await db.sessions.delete(id)
    },
    listSets: async ({ sessionId, exerciseId } = {}) => {
      const sets = sessionId !== undefined
        ? await db.sets.where('sessionId').equals(sessionId).toArray()
        : exerciseId !== undefined
          ? await db.sets.where('exerciseId').equals(exerciseId).toArray()
          : await db.sets.toArray()
      return sets.sort((a, b) => a.doneAt - b.doneAt)
    },
    saveSet: async (set) => { await db.sets.put(set) },
    deleteSet: async (id) => { await db.sets.delete(id) },
    transaction,
    exportAll: async () => transaction(async () => ({
      app: 'sport-control' as const, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(),
      data: { profile: await db.profile.toArray(), program: await db.program.toArray(), prefs: await db.prefs.toArray(), sessions: await db.sessions.toArray(), sets: await db.sets.toArray() },
    })),
    importAll: (backup) => transaction(async () => {
      await clearAll()
      await db.profile.bulkPut(backup.data.profile)
      await db.program.bulkPut(backup.data.program)
      await db.prefs.bulkPut(backup.data.prefs)
      await db.sessions.bulkPut(backup.data.sessions)
      await db.sets.bulkPut(backup.data.sets)
    }),
    wipe: () => transaction(clearAll),
  }
}

export class BackupError extends Error {
  constructor(readonly kind: 'ongeldig' | 'nieuwer') { super(kind) }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const known = (id: unknown): boolean => typeof id === 'string' && hasExercise(id)

/** Controleert een bestand volledig voordat er iets wordt overschreven. */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new BackupError('ongeldig') }
  if (!isObject(raw) || raw.app !== 'sport-control' || !isNumber(raw.schemaVersion) || !isObject(raw.data)) throw new BackupError('ongeldig')
  if (raw.schemaVersion > SCHEMA_VERSION) throw new BackupError('nieuwer')
  const { profile, program, prefs, sessions, sets } = raw.data
  const lists = [profile, program, prefs, sessions, sets]
  if (!lists.every((l) => Array.isArray(l) && l.every(isObject))) throw new BackupError('ongeldig')
  const [p, g, f, s, x] = lists as Record<string, unknown>[][]
  const valid =
    p!.length === 1 && p![0]!.id === 'profiel' && Array.isArray(p![0]!.trainingDays) && Array.isArray(p![0]!.equipment) && isObject(p![0]!.perMuscle) && isObject(p![0]!.loadSteps) &&
    g!.length === 1 && g![0]!.id === 'huidig' && Array.isArray(g![0]!.queue) && Array.isArray(g![0]!.days) &&
    (g![0]!.days as unknown[]).every((d) => isObject(d) && Array.isArray(d.exercises) && d.exercises.every((e) => isObject(e) && known(e.exerciseId))) &&
    f!.every((v) => typeof v.exerciseId === 'string') &&
    s!.every((v) => typeof v.id === 'string' && isNumber(v.startedAt) && Array.isArray(v.entries) && v.entries.every((e) => isObject(e) && known(e.exerciseId))) &&
    x!.every((v) => typeof v.id === 'string' && typeof v.sessionId === 'string' && known(v.exerciseId) && isNumber(v.weight) && isNumber(v.reps) && isNumber(v.doneAt))
  if (!valid) throw new BackupError('ongeldig')
  return migrateBackup(raw as unknown as Backup)
}

/** Oudere back-ups stap voor stap bijwerken, gelijk aan de Dexie-upgrades. */
function migrateBackup(backup: Backup): Backup {
  let { data } = backup
  if (backup.schemaVersion < 3) data = { ...data, profile: data.profile.map((p) => upgradeProfile(p as never) as never) }
  if (backup.schemaVersion < 4) data = { ...data, profile: data.profile.map((p) => mergeProfile(p as never)), program: data.program.map(mergeProgram), sessions: data.sessions.map(mergeSession) }
  if (backup.schemaVersion < 5) data = { ...data, program: data.program.map(groupProgram) }
  if (backup.schemaVersion < 6) {
    const next = data.profile[0] && splitGlutes(data.profile[0], data.program[0])
    data = { ...data, ...(next ? { profile: [next.profile], program: next.program ? [next.program] : [] } : {}), sessions: data.sessions.map(splitGlutesSession) }
  }
  return { ...backup, schemaVersion: SCHEMA_VERSION, data }
}

export const repo: Repository = createRepository(new SportControlDB())
