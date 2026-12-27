import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext } from 'react'
import type { Advice, ExercisePrefs, Profile, Program, Session, SetLog } from '../engine/types.ts'
import { createActions } from './actions.ts'
import { repo } from './repo.ts'

export const actions = createActions(repo)

/** Leest via de repository en ververst vanzelf na elke wijziging. undefined zolang het laadt. */
export const useLive = <T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined => useLiveQuery(query, deps)

export interface AppData { profile: Profile; program: Program; prefs: ExercisePrefs[]; sessions: Session[]; active: Session | null }

export const AppDataContext = createContext<AppData | null>(null)

export function useAppData(): AppData {
  const data = useContext(AppDataContext)
  if (!data) throw new Error('AppData ontbreekt')
  return data
}

export function useLoadAppData(): { ready: boolean; data: AppData | null } {
  const raw = useLive(async () => {
    const [profile, program, prefs, sessions] = await Promise.all([repo.getProfile(), repo.getProgram(), repo.listPrefs(), repo.listSessions()])
    return { profile, program, prefs, sessions }
  })
  if (!raw) return { ready: false, data: null }
  const { profile, program, prefs, sessions } = raw
  if (!profile || !program) return { ready: true, data: null }
  return { ready: true, data: { profile, program, prefs, sessions, active: sessions.find((s) => s.finishedAt === null) ?? null } }
}

export const useSets = (filter?: { sessionId?: string; exerciseId?: string }): SetLog[] | undefined =>
  useLive(() => repo.listSets(filter), [filter?.sessionId, filter?.exerciseId])

export const useAdvices = (ids: string[]): Record<string, Advice> | undefined =>
  useLive(async () => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await actions.adviceFor(id)] as const))), [ids.join()])
