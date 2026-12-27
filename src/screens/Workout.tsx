import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { getExercise } from '../data/exercises.ts'
import { actions, useAppData, useLive, useSets } from '../data/hooks.ts'
import { repo } from '../data/repo.ts'
import { repStep, MAX_REPS } from '../engine/progression.ts'
import { currentTarget, restRemaining } from '../engine/session.ts'
import { toExerciseSessions, type RecordKind } from '../engine/stats.ts'
import type { Exercise, Session, SessionEntry, SetLog } from '../engine/types.ts'
import { estimate1RM, loadFor, nextDown, nextUp, roundToExisting } from '../engine/weights.ts'
import { adviceText, t } from '../i18n/nl.ts'
import { Button, Confirm, IconButton, Numpad, Sheet } from '../ui/controls.tsx'
import { beep, unlockAudio, useNow, useWakeLock, vibrate } from '../ui/device.ts'
import { ExerciseMedia } from '../ui/ExerciseMedia.tsx'
import { mediaFor } from '../data/media.ts'
import { Icon } from '../ui/icons.tsx'
import { go } from '../ui/router.ts'
import { MuscleGroups, ReplacePanel, TechniqueList } from './exerciseParts.tsx'
import { NumberDial } from './NumberDial.tsx'
import { SetEditor } from './SetEditor.tsx'

interface RecordMoment { exercise: Exercise; kind: RecordKind; weight: number; reps: number }

/** Zo lang blijft "Rust voorbij" zichtbaar; daarna komt het advies terug. */
const REST_OVER_VISIBLE = 12_000

export function Workout({ session }: { session: Session }) {
  const { profile } = useAppData()
  const sets = useSets({ sessionId: session.id })
  const [sheet, setSheet] = useState<'overzicht' | 'afronden' | 'weggooien' | null>(null)
  const [record, setRecord] = useState<RecordMoment | null>(null)
  useWakeLock(profile.keepAwake)

  useEffect(() => {
    if (!record) return
    const id = setTimeout(() => setRecord(null), 1900)
    return () => clearTimeout(id)
  }, [record])

  const finish = async () => {
    if (!sets?.some((s) => s.kind === 'werk')) { await actions.discardWorkout(session.id); go('vandaag', true); return }
    go(`resultaat/${session.id}`, true)
    await actions.finishWorkout(session.id)
  }

  if (!sets) return <div className="h-dvh" />
  const current = session.entries.find((e) => e.uid === session.currentUid) ?? null

  return (
    <main className="fixed inset-0 mx-auto flex max-w-[560px] flex-col overflow-hidden bg-bg">
      <TopBar session={session} onOverview={() => setSheet('overzicht')} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={current?.uid ?? 'klaar'} className="flex min-h-0 flex-1 flex-col" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '-40%', opacity: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.9, 0.3, 1] }}>
          {current ? <Station session={session} entry={current} sets={sets} onRecord={setRecord} /> : <AllDone session={session} sets={sets} onFinish={() => void finish()} />}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>{record && <RecordFlash {...record} />}</AnimatePresence>

      {sheet === 'overzicht' && <Overview session={session} sets={sets} onClose={() => setSheet(null)} onFinish={() => setSheet('afronden')} onDiscard={() => setSheet('weggooien')} />}
      {sheet === 'afronden' && <Confirm title={t.workout.finishEarly} text={t.workout.finishEarlyText} action={t.workout.finish} onClose={() => setSheet(null)} onConfirm={() => void finish()} />}
      {sheet === 'weggooien' && <Confirm title={t.workout.discard} text={t.workout.discardText} action={t.workout.discard} onClose={() => setSheet(null)} onConfirm={() => void actions.discardWorkout(session.id).then(() => go('vandaag', true))} />}
    </main>
  )
}

function TopBar({ session, onOverview }: { session: Session; onOverview: () => void }) {
  const position = session.entries.findIndex((e) => e.uid === session.currentUid)
  return (
    <header className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-bg/85 to-transparent pt-safe">
      <div className="flex gap-1 px-4 pt-2" aria-hidden="true">
        {session.entries.map((e) => <span key={e.uid} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${e.status === 'klaar' ? 'bg-ink' : e.uid === session.currentUid ? 'bg-muted' : 'bg-body'}`} />)}
      </div>
      <div className="flex items-center justify-between px-2">
        <IconButton icon="down" label={t.workout.pause} onClick={() => go('vandaag')} />
        <button type="button" onClick={onOverview} className="press flex min-h-12 items-center gap-2 px-3 font-[650]">
          {position >= 0 && <><span>{t.muscle(session.entries[position]!.muscle)}</span><span className="text-muted">{t.workout.overviewOf(position + 1, session.entries.length)}</span></>}
          <Icon name="list" /><span className="sr-only">{t.workout.overview}</span>
        </button>
      </div>
    </header>
  )
}

function Station({ session, entry, sets, onRecord }: { session: Session; entry: SessionEntry; sets: SetLog[]; onRecord: (r: RecordMoment) => void }) {
  const { profile } = useAppData()
  const exercise = getExercise(entry.exerciseId)
  const step = profile.loadSteps[loadFor(exercise, profile.equipment)]
  const inc = repStep(exercise)
  const target = currentTarget(entry, sets)
  const mine = sets.filter((s) => s.entryUid === entry.uid)
  const warmups = mine.filter((s) => s.kind === 'opwarm').length

  const [warmup, setWarmup] = useState(false)
  const key = `${target.index}:${warmup ? `w${warmups}` : ''}`
  /** Lokale kopie, zodat snel tikken nooit op de opslag hoeft te wachten. */
  const [local, setLocal] = useState<{ key: string; weight?: number; reps?: number }>({ key })
  const draft = local.key === key ? local : { key }
  const warmWeight = target.weight === null ? null : exercise.weightMode === 'lichaam' ? 0 : exercise.weightMode === 'band' ? 1 : roundToExisting(target.weight * 0.5, step)
  const weight = draft.weight ?? (warmup ? warmWeight : target.weight)
  const [clockStart, setClockStart] = useState<number | null>(null)
  const clockNow = useNow(clockStart !== null, 200)
  const elapsed = clockStart === null ? null : Math.max(0, Math.floor((clockNow - clockStart) / 1000))
  const reps = elapsed ?? draft.reps ?? target.reps

  const [menu, setMenu] = useState<'meer' | 'techniek' | 'vervang' | 'stilstand' | 'gewicht' | null>(null)
  const [editing, setEditing] = useState<{ set: SetLog; index: number } | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const busy = useRef(false)

  const history = useLive(async () => toExerciseSessions((await repo.listSets({ exerciseId: exercise.id })).filter((s) => s.sessionId !== session.id), await repo.listSessions()), [exercise.id, session.id])
  const last = history?.filter((h) => !h.light).at(-1)

  const change = (patch: { weight?: number; reps?: number }) => {
    setLocal({ ...draft, ...patch })
    if (!warmup) void actions.setDraft(session.id, entry.uid, patch)
  }
  const save = async (chosen = weight) => {
    if (chosen === null) { setMenu('gewicht'); return }
    if (busy.current) return
    busy.current = true
    unlockAudio()
    if (profile.vibration) vibrate(18)
    setClockStart(null)
    setJustSaved(true)
    try {
      const result = await actions.completeSet(session.id, { entryUid: entry.uid, weight: chosen, reps, kind: warmup ? 'opwarm' : 'werk', expectedIndex: warmup ? warmups : target.index })
      setWarmup(false)
      if (result?.record) {
        if (profile.vibration) vibrate([60, 60, 60, 60, 160])
        onRecord({ exercise, kind: result.record, weight: chosen, reps })
      }
    } finally { setTimeout(() => { busy.current = false; setJustSaved(false) }, 380) }
  }

  const lastSet = sets.at(-1)
  const weightLabel = exercise.weightMode === 'band' ? t.workout.band : exercise.weightMode === 'lichaam' ? t.workout.extra : t.workout.weight
  const maxWeight = exercise.weightMode === 'band' ? 5 : 999
  const minWeight = exercise.weightMode === 'band' ? 1 : 0

  return (
    <>
      <ExerciseMedia exercise={exercise} variant="hero" compactWhenShort className={`min-h-[96px] w-full flex-1 ${mediaFor(exercise) ? '' : 'pt-[calc(56px+var(--safe-top))]'}`} />
      <div className="relative shrink-0 px-5">
        {mediaFor(exercise) && <div className="pointer-events-none absolute inset-x-0 bottom-full h-14 bg-gradient-to-t from-bg to-transparent" />}
        <div className={`relative flex items-end justify-between gap-2 ${mediaFor(exercise) ? '-mt-7' : 'mt-2'}`}>
          <button type="button" onClick={() => setMenu('techniek')} className="press min-w-0 flex-1 py-1 text-left" aria-label={`${exercise.name}. ${t.workout.technique}`}>
            <h1 className="title text-[clamp(24px,7vw,28px)] [overflow-wrap:anywhere]">{exercise.name}</h1>
            <p className="label mt-1"><span className="text-ink">{t.muscle(exercise.primary)}</span>{t.helping(exercise) && `, ${t.helping(exercise)}`}</p>
          </button>
          <IconButton icon="more" label={t.workout.more} className="-mr-3" onClick={() => setMenu('meer')} />
        </div>

        <div className="mt-2 flex min-h-12 items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t.workout.setOf(Math.min(target.index + 1, entry.config.sets), entry.config.sets)}>
          {mine.map((s) => {
            const n = mine.filter((x) => x.kind === s.kind && x.doneAt <= s.doneAt).length
            return (
              <motion.button key={s.id} type="button" initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 700, damping: 22 }} onClick={() => setEditing({ set: s, index: n })}
                aria-label={`${s.kind === 'opwarm' ? t.workout.editWarmup : t.workout.editSet(n)}: ${t.setShort(exercise, s.weight, s.reps)}`}
                className={`flex min-h-12 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-[680] ${s.kind === 'opwarm' ? 'bg-raised text-muted' : 'bg-ink text-bg'}`}>
                {s.kind === 'opwarm' ? t.workout.warmupShort : <Icon name="check" size={16} />}{t.setShort(exercise, s.weight, s.reps)}
              </motion.button>
            )
          })}
          {!warmup && target.index < entry.config.sets && <span className="shrink-0 px-1 text-[17px] font-[680]">{t.workout.setOf(target.index + 1, entry.config.sets)}</span>}
          {warmup && <span className="shrink-0 px-1 text-[17px] font-[680]">{t.workout.warmup}</span>}
          <span className="flex-1" />
          {target.index === 0 && <button type="button" aria-pressed={warmup} onClick={() => setWarmup(!warmup)} className="press min-h-12 shrink-0 pl-2 text-[15px] font-[620] text-muted">{warmup ? t.workout.warmupOff : t.workout.warmup}</button>}
          {target.index > 0 && lastSet && <IconButton icon="undo" label={t.workout.undo} className="-mr-3" onClick={() => void actions.removeSet(lastSet)} />}
        </div>

        <div className="mt-1 flex flex-col gap-1">
          <NumberDial label={weightLabel} unit={t.workout.weightUnit(exercise)} value={weight} placeholder="?" decimals={exercise.weightMode !== 'band'} min={minWeight} max={maxWeight}
            up={weight === null ? step.min : nextUp(weight, step)} down={weight === null ? null : nextDown(weight, step)} onChange={(v) => change({ weight: v })} />
          <NumberDial label={exercise.metric === 'seconden' ? t.workout.seconds : t.workout.reps} unit={t.workout.repsUnit(exercise)} value={reps} live={elapsed} decimals={false} min={1} max={MAX_REPS} up={reps + inc} down={reps > 1 ? Math.max(1, reps - inc) : null} onChange={(v) => change({ reps: v })} />
        </div>

        <Slot session={session} entry={entry} exercise={exercise} lastText={last ? t.setsSummary(exercise, last.sets) : null} warmup={warmup} running={clockStart !== null}
          onClock={exercise.metric === 'seconden' ? () => { unlockAudio(); if (clockStart === null) setClockStart(Date.now()); else { change({ reps: Math.max(1, elapsed ?? 1) }); setClockStart(null) } } : undefined}
          onStall={() => setMenu('stilstand')} />
      </div>

      <div className="shrink-0 px-5 pt-2 pb-[calc(16px+var(--safe-bottom))]">
        <Button variant="primary" size="lg" className="relative min-h-[76px] overflow-hidden !text-[24px]" onClick={() => void save()}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={justSaved ? 'ok' : 'klaar'} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -26, opacity: 0 }} transition={{ duration: 0.16 }} className="flex items-center gap-2">
              {justSaved ? <><Icon name="check" size={32} /><span className="sr-only">{t.workout.saved}</span></>
                : weight === null ? (exercise.weightMode === 'band' ? t.workout.chooseBand : t.workout.chooseWeight) : warmup ? t.workout.warmupDone : t.workout.done}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>

      {editing && <SetEditor set={editing.set} index={editing.index} onClose={() => setEditing(null)} />}
      {menu === 'gewicht' && <Numpad title={exercise.weightMode === 'band' ? t.workout.chooseBand : t.workout.chooseWeight} unit={t.workout.weightUnit(exercise)} initial={null} decimals={exercise.weightMode !== 'band'} min={minWeight} max={maxWeight} onClose={() => setMenu(null)} onSubmit={(v) => { change({ weight: v }); setMenu(null) }} />}
      {menu === 'techniek' && <Sheet title={exercise.name} onClose={() => setMenu(null)}><TechniqueList exercise={exercise} /></Sheet>}
      {menu === 'vervang' && (
        <Sheet title={t.replace.title(exercise.name)} onClose={() => setMenu(null)}>
          <ReplacePanel exerciseId={exercise.id} inWorkout={session.entries.map((e) => e.exerciseId)} onReplace={(id, scope) => {
            setMenu(null)
            void (async () => {
              await actions.replaceInSession(session.id, entry.uid, id, scope === 'vandaag' ? 'vandaag' : 'altijd')
              if (scope === 'nooit') await actions.excludeExercise(exercise.id, id)
            })()
          }} />
        </Sheet>
      )}
      {menu === 'stilstand' && (
        <Sheet title={t.workout.stallTitle} onClose={() => setMenu(null)}>
          <p className="mb-5 text-muted">{adviceText(exercise, entry.advice)}</p>
          <div className="flex flex-col gap-2">
            <Button className="min-h-14" onClick={() => { void actions.chooseOnStall(session.id, entry.uid, 'licht'); setLocal({ key: '' }); setMenu(null) }}>{t.workout.lighter}</Button>
            <Button className="min-h-14" onClick={() => setMenu('vervang')}>{t.workout.other}</Button>
            <Button className="min-h-14" onClick={() => { void actions.chooseOnStall(session.id, entry.uid, 'verder'); setMenu(null) }}>{t.workout.keepGoing}</Button>
          </div>
        </Sheet>
      )}
      {menu === 'meer' && (
        <Sheet title={exercise.name} onClose={() => setMenu(null)}>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['swap', t.workout.replace, () => setMenu('vervang')],
              ['later', t.workout.later, () => { void actions.postponeEntry(session.id, entry.uid); setMenu(null) }],
              ['skip', t.workout.skip, () => { void actions.skipEntry(session.id, entry.uid); setMenu(null) }],
              ['shield', t.workout.technique, () => setMenu('techniek')],
              ['plus', t.workout.addSet, () => { void actions.changeSetCount(session.id, entry.uid, 1); setMenu(null) }],
              ['minus', t.workout.removeSet, () => { void actions.changeSetCount(session.id, entry.uid, -1); setMenu(null) }],
            ] as const).map(([icon, label, run]) => (
              <button key={label} type="button" onClick={run} className="press flex min-h-[88px] flex-col items-start justify-between rounded-[var(--radius-control)] bg-raised p-4 text-left font-[650]"><Icon name={icon} />{label}</button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

/** Vaste plek boven de hoofdknop: rusttimer, of het advies met het resultaat van vorige keer. */
function Slot({ session, entry, exercise, lastText, warmup, running, onClock, onStall }: {
  session: Session; entry: SessionEntry; exercise: Exercise; lastText: string | null; warmup: boolean; running: boolean; onClock?: () => void; onStall: () => void
}) {
  const { profile } = useAppData()
  const now = useNow(session.restEndsAt !== null)
  const remaining = restRemaining(session.restEndsAt, now)
  const overFor = session.restEndsAt === null ? Infinity : now - session.restEndsAt
  const wasResting = useRef(false)

  useEffect(() => {
    if (remaining > 0) { wasResting.current = true; return }
    if (!wasResting.current) return
    wasResting.current = false
    // Alleen als het net gebeurde: geen piep als je later terugkomt of de rust overslaat.
    if (session.restEndsAt === null || Date.now() - session.restEndsAt > 3000) return
    if (profile.sound) beep()
    if (profile.vibration) vibrate([120, 80, 120, 80, 240])
  }, [remaining, session.restEndsAt, profile.sound, profile.vibration])

  const box = 'mt-3 flex h-[72px] items-center'
  if (remaining > 0 && !running) {
    const share = Math.min(1, remaining / Math.max(1, session.restTotal))
    const small = 'press min-h-12 shrink-0 rounded-full bg-raised px-3 text-[15px] font-[650] whitespace-nowrap'
    return (
      <div className={`${box} relative justify-between gap-2`} role="timer" aria-label={`${t.workout.rest} ${t.clock(remaining)}`}>
        <span className="flex items-baseline gap-2"><span className="label">{t.workout.rest}</span><span className="display text-[38px]">{t.clock(remaining)}</span></span>
        <span className="flex gap-1">
          <button type="button" className={small} aria-label={t.workout.minus15Label} onClick={() => void actions.adjustRest(session.id, -15)}>{t.workout.minus15}</button>
          <button type="button" className={small} aria-label={t.workout.plus15Label} onClick={() => void actions.adjustRest(session.id, 15)}>{t.workout.plus15}</button>
          <IconButton icon="skip" label={t.workout.skipRest} className="bg-raised" size={20} onClick={() => void actions.skipRest(session.id)} />
        </span>
        <span className="absolute inset-x-0 -top-1 h-1 overflow-hidden rounded-full bg-raised"><span className="block h-full origin-left bg-ink transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${share})` }} /></span>
      </div>
    )
  }
  if (overFor < REST_OVER_VISIBLE && !running) {
    return (
      <motion.button type="button" initial={{ scale: 0.94 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 16 }} onClick={() => void actions.skipRest(session.id)}
        className={`${box} title w-full justify-center rounded-[var(--radius-control)] bg-ink text-[24px] text-bg`}><span role="alert">{t.workout.restOver}</span></motion.button>
    )
  }
  return (
    <div className={`${box} justify-between gap-3`}>
      <p className="text-[14px] leading-snug text-muted">
        {warmup ? t.workout.warmupHint : <>
          {lastText !== null && <span className="block text-ink">{t.workout.lastTime} {lastText}</span>}
          {adviceText(exercise, entry.advice)}
        </>}
      </p>
      {onClock ? <Button className="shrink-0" onClick={onClock}>{running ? t.workout.stopClock : t.workout.startClock}</Button>
        : entry.advice.kind === 'stilstand' && !warmup && <Button className="shrink-0" onClick={onStall}>{t.workout.stallOptions}</Button>}
    </div>
  )
}

function RecordFlash({ exercise, kind, weight, reps }: RecordMoment) {
  return (
    <motion.div role="status" className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-end bg-accent px-5 pb-[calc(40px+var(--safe-bottom))] text-bg"
      initial={{ clipPath: 'inset(100% 0 0 0)' }} animate={{ clipPath: 'inset(0% 0 0 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.28, ease: [0.2, 0.9, 0.3, 1] }}>
      <motion.div initial={{ y: 60 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 22, delay: 0.08 }}>
        <p className="title text-[22px]">{exercise.name}</p>
        <p className="display mt-3 text-[clamp(60px,19vw,84px)]">{t.workout.record}</p>
        <p className="display mt-6 text-[clamp(44px,14vw,62px)]">{t.workout.recordValue(exercise, kind, weight, reps, estimate1RM(exercise, weight, reps))}</p>
        <p className="mt-2 text-[18px] font-[650]">{t.workout.recordKind(kind, exercise)}</p>
      </motion.div>
    </motion.div>
  )
}

function AllDone({ session, sets, onFinish }: { session: Session; sets: SetLog[]; onFinish: () => void }) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-[calc(76px+var(--safe-top))]">
        <h1 className="display text-[clamp(44px,14vw,60px)]">{t.workout.allDone}</h1>
        <p className="mt-3 mb-6 text-muted">{t.workout.allDoneText}</p>
        <SetsByEntry session={session} sets={sets} />
      </div>
      <div className="shrink-0 px-5 pt-3 pb-[calc(16px+var(--safe-bottom))]"><Button variant="primary" size="lg" className="min-h-[76px] !text-[24px]" onClick={onFinish}>{t.workout.finish}</Button></div>
    </>
  )
}

/** Alle sets per oefening, elke set aan te passen. */
export function SetsByEntry({ session, sets }: { session: Session; sets: SetLog[] }) {
  return (
    <MuscleGroups className="" listClass="flex flex-col gap-5" items={session.entries.filter((e) => sets.some((s) => s.entryUid === e.uid))} render={(e) => {
      const exercise = getExercise(e.exerciseId)
      return <li key={e.uid}><h4 className="mb-2 font-[680]">{exercise.name}</h4><SetChips exercise={exercise} sets={sets.filter((s) => s.entryUid === e.uid)} /></li>
    }} />
  )
}

function SetChips({ exercise, sets }: { exercise: Exercise; sets: SetLog[] }) {
  const [editing, setEditing] = useState<{ set: SetLog; index: number } | null>(null)
  return (
    <div className="flex flex-wrap gap-1.5">
      {sets.map((s) => {
        const n = sets.filter((x) => x.kind === s.kind && x.doneAt <= s.doneAt).length
        const text = t.setShort(exercise, s.weight, s.reps)
        return (
          <button key={s.id} type="button" onClick={() => setEditing({ set: s, index: n })} aria-label={`${s.kind === 'opwarm' ? t.workout.editWarmup : t.workout.editSet(n)}: ${text}`}
            className={`press min-h-12 rounded-full bg-raised px-4 text-[15px] font-[650] ${s.kind === 'opwarm' ? 'text-muted' : ''}`}>{s.kind === 'opwarm' && `${t.workout.warmupShort} `}{text}</button>
        )
      })}
      {editing && <SetEditor set={editing.set} index={editing.index} onClose={() => setEditing(null)} />}
    </div>
  )
}

function Overview({ session, sets, onClose, onFinish, onDiscard }: { session: Session; sets: SetLog[]; onClose: () => void; onFinish: () => void; onDiscard: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null)
  return (
    <Sheet title={t.workout.overview} onClose={onClose}>
      <MuscleGroups className="px-1" listClass="-mx-2" items={session.entries} setsOf={(e) => e.config.sets} render={(e) => {
          const i = session.entries.indexOf(e)
          const exercise = getExercise(e.exerciseId)
          const done = sets.filter((s) => s.entryUid === e.uid && s.kind === 'werk').length
          const now = e.uid === session.currentUid
          const status = now ? t.workout.current : e.status === 'klaar' ? t.workout.complete : e.status === 'overgeslagen' ? t.workout.skipped : t.workout.open
          return (
            <li key={e.uid} className={`flex flex-wrap items-center rounded-[var(--radius-control)] ${now ? 'bg-raised' : ''}`}>
              <button type="button" aria-label={e.status === 'klaar' ? t.workout.showSets(exercise.name) : t.workout.goTo(exercise.name)} aria-expanded={e.status === 'klaar' ? expanded === e.uid : undefined} className="press min-h-[60px] min-w-0 flex-1 px-3 py-2 text-left"
                onClick={() => { if (e.status === 'klaar') setExpanded(expanded === e.uid ? null : e.uid); else { void actions.goTo(session.id, e.uid); onClose() } }}>
                <span className="block font-[680]">{exercise.name}</span>
                <span className="label flex items-center gap-1">{e.status === 'klaar' && <Icon name="check" size={14} />}{status}, {t.workout.overviewOf(done, e.config.sets)} {t.sets(e.config.sets).split(' ')[1]}</span>
              </button>
              <IconButton icon="up" size={20} label={t.workout.moveUp(exercise.name)} disabled={i === 0} onClick={() => void actions.reorderEntry(session.id, i, -1)} />
              <IconButton icon="down" size={20} label={t.workout.moveDown(exercise.name)} disabled={i === session.entries.length - 1} onClick={() => void actions.reorderEntry(session.id, i, 1)} />
              {expanded === e.uid && <div className="w-full px-3 pb-3"><SetChips exercise={exercise} sets={sets.filter((s) => s.entryUid === e.uid)} /></div>}
            </li>
          )
        }} />
      <div className="mt-5 flex flex-col gap-2">
        <Button onClick={onFinish}>{t.workout.finishEarly}</Button>
        <Button variant="quiet" className="!text-muted" onClick={onDiscard}>{t.workout.discard}</Button>
      </div>
    </Sheet>
  )
}
