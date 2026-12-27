import { addDays, toISO, daysBetween } from '../engine/dates.ts'
import { workoutMinutes } from '../engine/duration.ts'
import { generateProgram, nextExercise, sortWorkout } from '../engine/generator.ts'
import { advise, configFor } from '../engine/progression.ts'
import { completeInQueue, hasFixedDays, moveFixedDay, moveTrainingDay, promoteInQueue, skipFixedDay, swapProgramDays, swapWeekdays, buildSchedule, swapFixedDates, swapInQueue } from '../engine/schedule.ts'
import { afterSet, dayOfSession, moveInGroups, moveItem, nextOpen, recheckEntry } from '../engine/session.ts'
import { newRecord, toExerciseSessions, type RecordKind } from '../engine/stats.ts'
import { groupOf } from '../engine/types.ts'
import type { Advice, ExercisePrefs, ISODate, PlannedExercise, Profile, Program, ProgramDay, Session, SessionEntry, SetLog, Weekday } from '../engine/types.ts'
import { loadFor } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { EXERCISES, getExercise } from './exercises.ts'
import type { Repository } from './repo.ts'

const WEEK_MS = 7 * 86_400_000
/** Laat afgerond? Dan telt de tijd tot kort na de laatste set. */
const IDLE_LIMIT = 30 * 60_000

export const newId = (): string => crypto.randomUUID()

export function dayMinutes(day: Pick<ProgramDay, 'exercises'>, profile: Profile, prefs: ExercisePrefs[]): number {
  return workoutMinutes(day.exercises.map((p) => {
    const exercise = getExercise(p.onceId ?? p.exerciseId)
    return { exercise, config: configFor(exercise, profile, prefs.find((x) => x.exerciseId === exercise.id)) }
  }))
}

export type ReplaceScope = 'vandaag' | 'altijd'

/** Alle handelingen die opslag en trainingslogica combineren. Elke wijziging is één transactie. */
export function createActions(repo: Repository, now: () => number = Date.now) {
  async function required<T>(value: Promise<T | null>, name: string): Promise<T> {
    const result = await value
    if (result === null) throw new Error(`${name} ontbreekt`)
    return result
  }
  const profileOf = () => required(repo.getProfile(), 'Profiel')
  const programOf = () => required(repo.getProgram(), 'Schema')

  async function adviceFor(exerciseId: string, skipSession?: string): Promise<Advice> {
    const [profile, prefs, sessions, sets] = [await profileOf(), await repo.listPrefs(), await repo.listSessions(), await repo.listSets({ exerciseId })]
    const exercise = getExercise(exerciseId)
    const pref = prefs.find((p) => p.exerciseId === exerciseId)
    const history = toExerciseSessions(sets.filter((s) => s.sessionId !== skipSession), sessions)
    return advise(exercise, configFor(exercise, profile, pref), profile.loadSteps[loadFor(exercise, profile.equipment)], history, now(), pref)
  }

  async function makeEntry(exerciseId: string, planned: PlannedExercise | null, skipSession?: string): Promise<SessionEntry> {
    const exercise = getExercise(exerciseId)
    const pref = (await repo.listPrefs()).find((p) => p.exerciseId === exerciseId)
    const advice = await adviceFor(exerciseId, skipSession)
    return {
      uid: newId(), plannedUid: planned?.uid ?? null, exerciseId, muscle: groupOf(exercise.primary), config: configFor(exercise, await profileOf(), pref),
      advice, status: 'open', light: advice.kind === 'licht', draft: null, recordShown: false,
    }
  }

  const editSession = (id: string, change: (session: Session) => Session | Promise<Session>): Promise<Session> =>
    repo.transaction(async () => {
      const session = await required(repo.getSession(id), 'Training')
      const next = await change(session)
      if (next !== session) await repo.saveSession(next)
      return next
    })
  const editEntry = (session: Session, uid: string, change: (e: SessionEntry) => SessionEntry): Session =>
    ({ ...session, entries: session.entries.map((e) => (e.uid === uid ? change(e) : e)) })
  const editProgram = (change: (program: Program) => Program): Promise<void> =>
    repo.transaction(async () => repo.saveProgram(change(await programOf())))
  const editDay = (dayId: string, change: (day: ProgramDay) => ProgramDay, edited = true): Promise<void> =>
    editProgram((p) => ({ ...p, edited: p.edited || edited, days: p.days.map((d) => (d.id === dayId ? change(d) : d)) }))

  /** Verschuivingen van langer dan twee weken geleden doen niets meer. */
  const editOverrides = (change: (program: Program) => Program['dayOverrides']): Promise<void> =>
    editProgram((p) => ({ ...p, dayOverrides: Object.fromEntries(Object.entries(change(p)).filter(([date]) => date >= addDays(toISO(now()), -14))) }))

  const startWorkout = (dayId: string): Promise<Session> => repo.transaction(async () => {
    const active = await repo.getActiveSession()
    if (active) return active
    const day = (await programOf()).days.find((d) => d.id === dayId)
    if (!day) throw new Error(`Onbekende training: ${dayId}`)
    const entries: SessionEntry[] = []
    for (const planned of day.exercises) entries.push(await makeEntry(planned.onceId ?? planned.exerciseId, planned))
    const session: Session = {
      id: newId(), dayId, dayKind: day.kind, dayVariant: day.variant, ...(day.kind === 'eigen' ? { dayMuscles: day.muscles } : {}), startedAt: now(), finishedAt: null, entries,
      currentUid: entries[0]?.uid ?? null, restEndsAt: null, restTotal: 0,
    }
    await repo.saveSession(session)
    return session
  })

  return {
    adviceFor,

    /** Slaat het profiel op en bouwt het schema (opnieuw) op. */
    saveProfileAndRebuild: (profile: Profile) => repo.transaction(async () => {
      const previous = await repo.getProgram()
      await repo.saveProfile(profile)
      await repo.saveProgram(generateProgram({
        library: EXERCISES, profile, prefs: await repo.listPrefs(), previous, block: previous?.block ?? 0, blockStart: previous?.blockStart ?? toISO(now()), today: toISO(now()),
      }))
    }),
    /** Nieuw plan uit de vragen: spiergroepen, aantallen en zelf ingevulde gewichten per oefening. */
    savePlan: (profile: Profile, weights: Record<string, number>) => repo.transaction(async () => {
      const previous = await repo.getProgram()
      for (const p of await repo.listPrefs()) await repo.updatePrefs(p.exerciseId, { sets: undefined, repMin: undefined, repMax: undefined })
      for (const [id, startWeight] of Object.entries(weights)) await repo.updatePrefs(id, { startWeight, startAt: now() })
      await repo.saveProfile(profile)
      await repo.saveProgram(generateProgram({
        library: EXERCISES, profile, prefs: await repo.listPrefs(), previous: previous && { ...previous, dayOverrides: {} }, block: previous?.block ?? 0, blockStart: previous?.blockStart ?? toISO(now()), today: toISO(now()),
      }))
    }),
    saveProfile: (profile: Profile) => repo.saveProfile(profile),
    /** Wijziging vanuit Profiel. Andere sportdagen maken eerder verschoven dagen ongeldig. */
    applyProfile: (profile: Profile, rebuild: boolean) => repo.transaction(async () => {
      const [old, program, prefs] = [await profileOf(), await programOf(), await repo.listPrefs()]
      const daysChanged = old.trainingDays.join() !== profile.trainingDays.join()
      const base = daysChanged ? { ...program, dayOverrides: {} } : program
      await repo.saveProfile(profile)
      await repo.saveProgram(rebuild ? generateProgram({ library: EXERCISES, profile, prefs, previous: base, block: base.block, blockStart: base.blockStart, today: toISO(now()) }) : base)
    }),

    // Training
    startWorkout,

    /** Slaat een set op. `expectedIndex` vangt dubbel tikken af: dezelfde set komt er nooit twee keer in. */
    completeSet: (sessionId: string, input: { entryUid: string; weight: number; reps: number; kind: SetLog['kind']; expectedIndex: number }): Promise<{ record: RecordKind | null } | null> =>
      repo.transaction(async () => {
        const session = await required(repo.getSession(sessionId), 'Training')
        const entry = session.entries.find((e) => e.uid === input.entryUid)
        const sets = await repo.listSets({ sessionId })
        const done = sets.filter((s) => s.entryUid === input.entryUid && s.kind === input.kind).length
        if (!entry || done !== input.expectedIndex) return null
        const time = Math.max(now(), (sets.at(-1)?.doneAt ?? 0) + 1)
        const set: SetLog = { id: newId(), sessionId, entryUid: entry.uid, exerciseId: entry.exerciseId, kind: input.kind, weight: input.weight, reps: input.reps, doneAt: time }
        const earlier = (await repo.listSets({ exerciseId: entry.exerciseId })).filter((s) => s.sessionId !== sessionId)
        const record = entry.recordShown ? null : newRecord(getExercise(entry.exerciseId), earlier, set)
        await repo.saveSet(set)
        const next = afterSet(session, set, [...sets, set], time)
        await repo.saveSession(record ? editEntry(next, entry.uid, (e) => ({ ...e, recordShown: true })) : next)
        return { record }
      }),

    /**
     * Een hele oefening in één keer invullen: zelfde gewicht en herhalingen voor alle sets. Start zo nodig de training.
     * `uid` is de oefening in de lopende training of, als die er nog niet is, in het schema.
     */
    completeExercise: (dayId: string, uid: string, input: { weight: number; reps: number; sets: number }): Promise<{ session: Session; record: RecordKind | null } | null> =>
      repo.transaction(async () => {
        const session = (await repo.getActiveSession()) ?? await startWorkout(dayId)
        const entry = session.entries.find((e) => e.uid === uid || e.plannedUid === uid)
        if (!entry || entry.status === 'klaar') return null
        const sets = await repo.listSets({ sessionId: session.id })
        const earlier = (await repo.listSets({ exerciseId: entry.exerciseId })).filter((s) => s.sessionId !== session.id)
        const time = Math.max(now(), (sets.at(-1)?.doneAt ?? 0) + 1)
        const logged = Array.from({ length: input.sets }, (_, i): SetLog => ({ id: newId(), sessionId: session.id, entryUid: entry.uid, exerciseId: entry.exerciseId, kind: 'werk', weight: input.weight, reps: input.reps, doneAt: time + i }))
        for (const set of logged) await repo.saveSet(set)
        const record = entry.recordShown || !logged[0] ? null : newRecord(getExercise(entry.exerciseId), earlier, logged[0])
        const marked = editEntry(session, entry.uid, (e) => ({ ...e, status: 'klaar', draft: null, recordShown: e.recordShown || record !== null }))
        const next: Session = { ...marked, currentUid: session.currentUid === entry.uid ? nextOpen(marked.entries, entry.uid) : session.currentUid, restEndsAt: null }
        await repo.saveSession(next)
        return { session: next, record }
      }),

    setDraft: (sessionId: string, uid: string, draft: SessionEntry['draft']) =>
      editSession(sessionId, (s) => editEntry(s, uid, (e) => ({ ...e, draft: draft && { ...e.draft, ...draft } }))),

    updateSet: (set: SetLog) => repo.saveSet(set),

    removeSet: (set: SetLog) => repo.transaction(async () => {
      await repo.deleteSet(set.id)
      const session = await repo.getSession(set.sessionId)
      if (!session || session.finishedAt !== null) return
      const entry = session.entries.find((e) => e.uid === set.entryUid)
      // Ongedaan maken zet de waarden terug, zodat opnieuw opslaan één tik blijft.
      const restored = entry && set.kind === 'werk' ? editEntry(session, entry.uid, (e) => ({ ...e, draft: { weight: set.weight, reps: set.reps } })) : session
      await repo.saveSession({ ...recheckEntry(restored, set.entryUid, await repo.listSets({ sessionId: set.sessionId })), restEndsAt: null })
    }),

    adjustRest: (sessionId: string, delta: number) =>
      editSession(sessionId, (s) => (s.restEndsAt === null ? s : { ...s, restEndsAt: Math.max(now(), s.restEndsAt + delta * 1000), restTotal: Math.max(15, s.restTotal + delta) })),
    skipRest: (sessionId: string) => editSession(sessionId, (s) => ({ ...s, restEndsAt: null })),

    goTo: (sessionId: string, uid: string) => editSession(sessionId, async (s) => {
      const sets = await repo.listSets({ sessionId })
      const opened = editEntry(s, uid, (e) => ({ ...e, status: e.status === 'overgeslagen' ? 'open' : e.status }))
      return recheckEntry({ ...opened, currentUid: uid }, uid, sets)
    }),
    skipEntry: (sessionId: string, uid: string) => editSession(sessionId, (s) => {
      const next = editEntry(s, uid, (e) => ({ ...e, status: 'overgeslagen', draft: null }))
      return { ...next, currentUid: s.currentUid === uid ? nextOpen(next.entries, uid) : s.currentUid }
    }),
    /** Apparaat bezet: deze oefening komt na de eerstvolgende open oefening. */
    postponeEntry: (sessionId: string, uid: string) => editSession(sessionId, (s) => {
      const target = nextOpen(s.entries, uid)
      if (!target || target === uid) return s
      const entry = s.entries.find((e) => e.uid === uid)!
      const rest = s.entries.filter((e) => e.uid !== uid)
      rest.splice(rest.findIndex((e) => e.uid === target) + 1, 0, entry)
      return { ...s, entries: rest, currentUid: target }
    }),
    reorderEntry: (sessionId: string, index: number, delta: -1 | 1) => editSession(sessionId, (s) => ({ ...s, entries: moveItem(s.entries, index, delta) })),
    changeSetCount: (sessionId: string, uid: string, delta: -1 | 1) => editSession(sessionId, async (s) => {
      const sets = await repo.listSets({ sessionId })
      const changed = editEntry(s, uid, (e) => ({ ...e, config: { ...e.config, sets: Math.max(1, Math.min(10, e.config.sets + delta)) } }))
      return recheckEntry(changed, uid, sets)
    }),

    /** Vervangt een oefening in de lopende training. Al gedane sets van de oude oefening blijven bewaard. */
    replaceInSession: (sessionId: string, uid: string, exerciseId: string, scope: ReplaceScope) => repo.transaction(async () => {
      const session = await required(repo.getSession(sessionId), 'Training')
      const old = session.entries.find((e) => e.uid === uid)
      if (!old) return
      const day = (await programOf()).days.find((d) => d.id === session.dayId)
      const fresh = await makeEntry(exerciseId, day?.exercises.find((p) => p.uid === old.plannedUid) ?? null, sessionId)
      const hasSets = (await repo.listSets({ sessionId })).some((s) => s.entryUid === uid)
      const entries = session.entries.flatMap((e) => (e.uid !== uid ? [e] : hasSets ? [{ ...e, status: 'overgeslagen' as const, draft: null }, fresh] : [fresh]))
      await repo.saveSession({ ...session, entries, currentUid: session.currentUid === uid ? fresh.uid : session.currentUid })
      if (scope === 'altijd') await replaceAlways(old.exerciseId, exerciseId)
    }),

    chooseOnStall: (sessionId: string, uid: string, choice: 'licht' | 'verder') => repo.transaction(async () => {
      const session = await required(repo.getSession(sessionId), 'Training')
      const entry = session.entries.find((e) => e.uid === uid)
      if (!entry) return
      await repo.updatePrefs(entry.exerciseId, choice === 'licht' ? { stallResetAt: now(), lightUntil: now() + WEEK_MS } : { stallResetAt: now() })
      const advice = await adviceFor(entry.exerciseId, sessionId)
      await repo.saveSession(editEntry(session, uid, (e) => ({ ...e, advice, light: choice === 'licht', draft: null })))
    }),

    finishWorkout: (sessionId: string) => repo.transaction(async () => {
      const session = await required(repo.getSession(sessionId), 'Training')
      if (session.finishedAt !== null) return
      const sets = await repo.listSets({ sessionId })
      const last = sets.at(-1)?.doneAt ?? session.startedAt
      const finishedAt = now() - last > IDLE_LIMIT ? last + 60_000 : Math.max(now(), last)
      await repo.saveSession({ ...session, finishedAt, currentUid: null, restEndsAt: null })
      const program = await programOf()
      await repo.saveProgram({
        ...program, queue: completeInQueue(program.queue, session.dayId),
        days: program.days.map((d) => (d.id === session.dayId ? { ...d, exercises: d.exercises.map(withoutOnce) } : d)),
      })
    }),
    discardWorkout: (sessionId: string) => repo.transaction(() => repo.deleteSession(sessionId)),

    // Schema
    replaceInDay: (dayId: string, uid: string, exerciseId: string, scope: ReplaceScope) => repo.transaction(async () => {
      const day = (await programOf()).days.find((d) => d.id === dayId)
      const planned = day?.exercises.find((p) => p.uid === uid)
      if (!planned) return
      if (scope === 'altijd') {
        await replaceAlways(planned.exerciseId, exerciseId)
        await editDay(dayId, (d) => ({ ...d, exercises: d.exercises.map((p) => (p.uid === uid ? withoutOnce(p) : p)) }), false)
      } else {
        await editDay(dayId, (d) => ({ ...d, exercises: d.exercises.map((p) => (p.uid === uid ? (p.exerciseId === exerciseId ? withoutOnce(p) : { ...p, onceId: exerciseId }) : p)) }), false)
      }
    }),
    /** Eén tik: de volgende passende oefening, voortaan op deze dag. Geeft terug wat er stond, om het ongedaan te maken. */
    swapInDay: (dayId: string, uid: string): Promise<PlannedExercise | null> => repo.transaction(async () => {
      const day = (await programOf()).days.find((d) => d.id === dayId)
      const old = day?.exercises.find((p) => p.uid === uid)
      if (!day || !old) return null
      const { equipment, experience } = await profileOf()
      const next = nextExercise(old.onceId ?? old.exerciseId, day.exercises.flatMap((p) => (p.uid === uid ? [] : [p.exerciseId, p.onceId ?? p.exerciseId])), EXERCISES, equipment, await repo.listPrefs(), experience)
      if (!next) return null
      await setPlanned(dayId, { ...withoutOnce(old), exerciseId: next.id })
      return old
    }),
    undoSwap: (dayId: string, old: PlannedExercise) => setPlanned(dayId, old),
    /** Nooit meer tonen, met direct een vervanger in het schema en eventueel in de lopende training. */
    excludeExercise: async (exerciseId: string, replacement: string) => repo.transaction(async () => {
      await replaceAlways(exerciseId, replacement)
      await repo.updatePrefs(exerciseId, { excluded: true })
    }),
    /** Zet een verborgen of vervangen oefening terug. Een zelf aangepast schema blijft staan. */
    restoreExercise: (exerciseId: string) => repo.transaction(async () => {
      const replacedBy = (await repo.listPrefs()).find((p) => p.exerciseId === exerciseId)?.replacedBy
      await repo.updatePrefs(exerciseId, { excluded: undefined, replacedBy: undefined })
      const program = await programOf()
      if (program.edited) return
      const previous = { ...program, days: program.days.map((d) => ({ ...d, exercises: d.exercises.map((p) => (p.exerciseId === replacedBy ? { ...p, exerciseId } : p)) })) }
      await repo.saveProgram(generateProgram({ library: EXERCISES, profile: await profileOf(), prefs: await repo.listPrefs(), previous, block: program.block, blockStart: program.blockStart }))
    }),
    reorderInDay: (dayId: string, index: number, delta: -1 | 1) => editDay(dayId, (d) => ({ ...d, exercises: moveInGroups(d.exercises, index, delta) })),
    removeFromDay: (dayId: string, uid: string) => editDay(dayId, (d) => (d.exercises.length > 1 ? { ...d, exercises: d.exercises.filter((p) => p.uid !== uid) } : d)),
    addToDay: (dayId: string, exerciseId: string) => editDay(dayId, (d) => ({
      ...d, exercises: sortWorkout([...d.exercises, { uid: `${dayId}:extra:${newId()}`, exerciseId, muscle: groupOf(getExercise(exerciseId).primary), role: 'aanvullend' }], getExercise),
    })),
    updatePrefs: (exerciseId: string, patch: Partial<Omit<ExercisePrefs, 'exerciseId'>>) => repo.transaction(() => repo.updatePrefs(exerciseId, patch)),
    /** Verschuift een training eenmalig. */
    moveDay: (from: ISODate, to: ISODate) => repo.transaction(async () => {
      const [{ trainingDays }, sessions] = [await profileOf(), await repo.listSessions()]
      await editOverrides((p) => (hasFixedDays(p.days) ? moveFixedDay(p, sessions, from, to) : moveTrainingDay(p.dayOverrides, trainingDays, from, to)))
    }),
    /** Slepen in de week: de training gaat naar `to`; wat daar stond komt ervoor terug. */
    swapDates: (from: ISODate, to: ISODate) => repo.transaction(async () => {
      const [{ trainingDays }, sessions, program] = [await profileOf(), await repo.listSessions(), await programOf()]
      const today = toISO(now())
      if (hasFixedDays(program.days)) return editOverrides((p) => swapFixedDates(p, sessions, from, to, today))
      const last = from > to ? from : to
      const plan = buildSchedule(program, trainingDays, sessions, today, daysBetween(today, last) + 1, today)
      const [a, b] = [from, to].map((date) => plan.find((d) => d.date === date)?.dayId)
      if (a && b) return editProgram((p) => ({ ...p, queue: swapInQueue(p.queue, a, b) }))
      return editOverrides((p) => moveTrainingDay(p.dayOverrides, trainingDays, from, to))
    }),
    /** Zet het rooster terug zoals het voor het slepen was. */
    restorePlan: ({ dayOverrides, queue }: Pick<Program, 'dayOverrides' | 'queue'>) => editProgram((p) => ({ ...p, dayOverrides, queue })),
    /** Deze keer niet. In de doorlopende rij schuift de training door; bij een vaste dag vervalt hij eenmalig. */
    skipDay: (date: ISODate) => editOverrides((p) => (hasFixedDays(p.days) ? skipFixedDay(p.dayOverrides, p.days, date) : { ...p.dayOverrides, [date]: false })),
    /** Voortaan op een andere weekdag; staat daar al een training, dan wisselen ze. */
    moveWeekday: (from: Weekday, to: Weekday) => repo.transaction(async () => {
      await repo.saveProfile(swapWeekdays(await profileOf(), from, to))
      await repo.saveProgram(swapProgramDays(await programOf(), from, to, toISO(now())))
    }),
    /** Haalt alle verschuivingen vanaf vandaag weg. */
    resetMoves: () => editProgram((p) => ({ ...p, dayOverrides: Object.fromEntries(Object.entries(p.dayOverrides).filter(([date]) => date < toISO(now()))) })),
    promoteDay: (dayId: string) => editProgram((p) => ({ ...p, queue: promoteInQueue(p.queue, dayId) })),
    renewBlock: (renew: boolean) => repo.transaction(async () => {
      const program = await programOf()
      const blockStart = toISO(now())
      if (!renew) return repo.saveProgram({ ...program, blockStart })
      const next = generateProgram({ library: EXERCISES, profile: await profileOf(), prefs: await repo.listPrefs(), block: program.block + 1, blockStart })
      await repo.saveProgram({ ...next, queue: program.queue, dayOverrides: program.dayOverrides })
    }),
  }

  function setPlanned(dayId: string, planned: PlannedExercise): Promise<void> {
    return editDay(dayId, (d) => ({ ...d, exercises: d.exercises.map((p) => (p.uid === planned.uid ? planned : p)) }))
  }

  function withoutOnce(p: PlannedExercise): PlannedExercise {
    const { onceId, ...rest } = p
    return rest
  }

  /** Overal in het schema, tenzij de vervanger al in die training staat. */
  async function replaceAlways(from: string, to: string): Promise<void> {
    await repo.updatePrefs(from, { replacedBy: to })
    // Een oude omweg terug zou een kring maken.
    if ((await repo.listPrefs()).some((p) => p.exerciseId === to && p.replacedBy === from)) await repo.updatePrefs(to, { replacedBy: undefined })
    const program = await programOf()
    await repo.saveProgram({
      ...program,
      days: program.days.map((d) => (d.exercises.some((p) => p.exerciseId === to) ? d : { ...d, exercises: d.exercises.map((p) => (p.exerciseId === from ? { ...withoutOnce(p), exerciseId: to } : p)) })),
    })
  }
}

export type Actions = ReturnType<typeof createActions>

/** Puntkomma en decimale komma, zodat een Nederlandse spreadsheet het direct goed leest. */
export async function exportCsv(repo: Repository): Promise<string> {
  const [sessions, sets] = [await repo.listSessions(), await repo.listSets()]
  const counts = new Map<string, number>()
  const rows = sessions.flatMap((session) => sets.filter((s) => s.sessionId === session.id).map((s) => {
    const e = getExercise(s.exerciseId)
    const key = `${s.entryUid}:${s.kind}`
    const index = (counts.get(key) ?? 0) + 1
    counts.set(key, index)
    return [toISO(s.doneAt), t.dayName(dayOfSession(session)), e.name, t.muscle(e.primary), s.kind === 'werk' ? t.csv.work : t.csv.warmup,
      index, String(s.weight).replace('.', ','), t.csv.modes[e.weightMode], s.reps, t.workout.repsUnit(e)]
  }))
  const cell = (v: string | number) => (/[";\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))
  return '\uFEFF' + [t.csv.header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
}
