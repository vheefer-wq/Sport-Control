import { useState, type ReactNode } from 'react'
import { dayMinutes } from '../data/actions.ts'
import { EXERCISES, getExercise } from '../data/exercises.ts'
import { actions, useAdvices, useAppData, useSets } from '../data/hooks.ts'
import { addDays, daysBetween, fromISO, weekdayOf, weekStart } from '../engine/dates.ts'
import { canDo, clashes } from '../engine/generator.ts'
import { configFor } from '../engine/progression.ts'
import { blockFinished, buildSchedule, hasFixedDays, openTrainings, type ScheduleDay } from '../engine/schedule.ts'
import { dayOfSession } from '../engine/session.ts'
import { plannedWeeklySets, volumeStatus } from '../engine/stats.ts'
import { groupOf, MUSCLES, type PlannedExercise, type ISODate, type Program, type Session, type Weekday } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { bestView, BodyMap } from '../ui/BodyMap.tsx'
import { Button, IconButton, Segmented, Sheet, Toast } from '../ui/controls.tsx'
import { unlockAudio, useToday } from '../ui/device.ts'
import { Icon } from '../ui/icons.tsx'
import { go } from '../ui/router.ts'
import { ExerciseRow, MuscleGroups } from './exerciseParts.tsx'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { MoveSheet } from './MoveSheet.tsx'
import { useDayDrag } from './useDayDrag.ts'
import { useSwap } from './useSwap.tsx'

/** De maandag die je het laatst bekeek, zodat Week en Dag dezelfde week tonen. */
let viewed: { monday: ISODate; on: ISODate } | null = null
const view = (monday: ISODate, on: ISODate) => { viewed = { monday, on } }

interface WeekDay extends ScheduleDay { /** Gemist, nog te doen of te verslepen. */ open: boolean }

/** Maandag tot en met zondag. Een gemiste training blijft op zijn eigen dag staan tot hij gedaan of verplaatst is. */
function useWeek(monday: ISODate): { days: WeekDay[]; missed: { date: ISODate; dayId: string }[] } {
  const { profile, program, sessions, active } = useAppData()
  const today = useToday()
  const missed = active ? [] : openTrainings(program, sessions, today)
  const days = buildSchedule(program, profile.trainingDays, sessions, monday, 7, today).map((d) => {
    const open = d.status === 'rust' ? missed.find((m) => m.date === d.date) : undefined
    return { ...d, dayId: open?.dayId ?? d.dayId, open: Boolean(open) }
  })
  return { days, missed }
}

function Header({ mode, monday, onMode, onWeek }: { mode: 'week' | 'dag'; monday: ISODate; onMode: () => void; onWeek: (step: 1 | -1) => void }) {
  const today = useToday()
  const ahead = daysBetween(weekStart(today), monday) / 7
  const range = t.schema.range(monday, addDays(monday, 6))
  return (
    <>
      <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h1 className="display text-[clamp(32px,9.4vw,40px)]">{t.schema.title}</h1>
        <div className="w-[136px] shrink-0"><Segmented label={t.schema.view} value={mode} onChange={(v) => { if (v !== mode) onMode() }} options={[{ value: 'week', label: t.schema.week }, { value: 'dag', label: t.schema.day }]} /></div>
      </header>
      <div className="flex items-center justify-between pr-2 pl-5">
        <div aria-live="polite"><h2 className="title text-[18px]">{ahead === 0 ? t.schema.thisWeek : ahead === 1 ? t.schema.nextWeek : range}</h2>{(ahead === 0 || ahead === 1) && <p className="label">{range}</p>}</div>
        <div className="flex"><IconButton icon="back" label={t.schema.previous} onClick={() => onWeek(-1)} /><IconButton icon="forward" label={t.schema.following} disabled={ahead >= 8} onClick={() => onWeek(1)} /></div>
      </div>
    </>
  )
}

/** Op een dag zonder iets te doen aan het eind van de week kijk je vooruit. */
function useStartMonday(): ISODate {
  const { profile, program, sessions } = useAppData()
  const today = useToday()
  if (viewed?.on === today) return viewed.monday
  const monday = weekStart(today)
  const rest = buildSchedule(program, profile.trainingDays, sessions, today, 7 - weekdayOf(today), today)
  return rest.some((d) => d.status === 'gepland') ? monday : addDays(monday, 7)
}

interface Moved { name: string; to: ISODate; weekday: Weekday | null; before: Pick<Program, 'dayOverrides' | 'queue'> | null }

export function Schema() {
  const { profile, program, prefs, sessions, active } = useAppData()
  const today = useToday()
  const startMonday = useStartMonday()
  const [monday, setMonday] = useState(startMonday)
  const [moving, setMoving] = useState<{ date: ISODate; dayId: string } | null>(null)
  const [moved, setMoved] = useState<Moved | null>(null)
  const { days, missed } = useWeek(monday)
  const elsewhere = missed.filter((m) => m.date < monday && monday <= today)
  const shifted = Object.keys(program.dayOverrides).some((date) => date >= today)
  const fixed = hasFixedDays(program.days)
  const show = (next: ISODate) => { view(next, today); setMonday(next) }
  const nameOf = (id: string | null) => { const d = program.days.find((x) => x.id === id); return d ? t.dayName(d) : t.schema.rest }

  const canDrop = days.map((d) => d.date >= today && d.status !== 'gedaan' && !(active && d.date === today))
  const drag = useDayDrag({
    canDrop, version: program,
    onDrop: async (a, b) => {
      const from = days[a]!
      const to = days[b]!.date
      const day = program.days.find((d) => d.id === from.dayId)
      if (!day) return
      const { dayOverrides, queue } = program
      await actions.swapDates(from.date, to)
      setMoved({ name: t.dayName(day), to, weekday: fixed && !from.open && day.weekday !== weekdayOf(to) ? day.weekday ?? null : null, before: { dayOverrides, queue } })
    },
  })
  const setsFor = (id: string) => configFor(getExercise(id), profile, prefs.find((p) => p.exerciseId === id)).sets
  const volume = plannedWeeklySets(program, profile.trainingDays.length, getExercise, setsFor)
  // Wat je bewust niet kiest, is geen waarschuwing waard.
  const planned = new Set(program.days.flatMap((d) => d.muscles))
  const names = (status: string) => MUSCLES.filter((m) => (planned.has(m) || !hasFixedDays(program.days)) && volumeStatus(volume[m]) === status).map((m) => t.muscle(m).toLowerCase()).join(', ')
  const low = names('veel-te-laag')
  const high = names('veel-te-hoog')


  return (
    <main className="pt-safe pb-8">
      <Header mode="week" monday={monday} onWeek={(step) => show(addDays(monday, step * 7))}
        onMode={() => { view(monday, today); go(`schema/${days.find((d) => d.date === today)?.date ?? days.find((d) => d.dayId)?.date ?? monday}`) }} />
      <ul className="mt-2">
        {days.map((d, i) => {
          const session = sessions.find((s) => s.id === d.sessionId)
          const day = program.days.find((x) => x.id === d.dayId)
          const isToday = d.date === today
          const name = session ? t.dayName(dayOfSession(session)) : nameOf(d.dayId)
          const movable = day && !session && !(active && isToday)
          const lifted = drag.from === i
          const surface = drag.active && lifted ? 'relative z-10 bg-raised' : ''
          const meta = session ? t.schema.done : day && `${d.open ? `${t.schema.open}, ` : ''}${t.exercises(day.exercises.length)}, ${t.minutes(dayMinutes(day, profile, prefs))}`
          return (
            <li key={d.date} className={`flex min-h-[70px] items-stretch ${isToday ? 'bg-raised' : ''} ${drag.active && !canDrop[i] && !lifted ? 'opacity-35' : ''}`}>
              <button type="button" onClick={() => { view(monday, today); go(`schema/${d.date}`) }} aria-label={`${t.date(d.date)}, ${name}${session ? `, ${t.schema.done}` : ''}`}
                className="press flex min-w-0 flex-1 items-stretch text-left">
                <span className="flex w-[74px] shrink-0 flex-col justify-center pl-5"><span className={`title block text-[18px] ${isToday || (drag.active && drag.over === i) ? '' : 'text-muted'}`}>{t.weekdayShort(weekdayOf(d.date))}</span><span className="label">{fromISO(d.date).getDate()}</span></span>
                <span style={drag.style(i)} className={`flex min-w-0 flex-1 items-center gap-3 rounded-l-[14px] pr-1 pl-2 ${surface}`}>
                  <span className="min-w-0 flex-1">
                    {!session && !day ? <span className="text-muted">{name}</span> : <><span className={`title block ${name.length > 14 ? 'text-[18px]' : 'text-[21px]'}`}>{name}</span><span className="label">{meta}</span></>}
                  </span>
                  {session ? <span className="grid size-9 place-items-center rounded-full bg-ink text-bg"><Icon name="check" size={20} /></span> : day && <BodyMap primary={day.muscles} view={day.kind === 'eigen' ? bestView(day.muscles) : day.kind === 'pull' ? 'achter' : 'voor'} className="h-[60px]" label="" />}
                </span>
              </button>
              {/* Slepen om te verplaatsen, tikken voor de lijst met dagen: nooit alleen via een veeg. */}
              <span style={drag.style(i)} className={`flex w-[58px] shrink-0 items-center rounded-r-[14px] ${surface}`}>
                {movable && <button type="button" {...drag.handle(i, () => setMoving({ date: d.date, dayId: day.id }))} aria-label={`${t.move.title(name)}, ${t.date(d.date)}`}
                  className="grid h-14 w-12 !cursor-grab !touch-none place-items-center rounded-full text-muted active:text-ink [-webkit-touch-callout:none]"><Icon name="greep" /></button>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="label px-5 pt-3">{t.move.drag}</p>
      {shifted && <Button variant="quiet" icon="undo" className="mx-0 mt-1" onClick={() => void actions.resetMoves()}>{t.move.reset}</Button>}
      {elsewhere.length > 0 && (
        <section className="mt-7 pl-5">
          <h2 className="title text-[19px]">{t.today.openTitle}</h2>
          <ul>
            {elsewhere.map((m) => <li key={m.date} className="flex min-h-[64px] items-center justify-between"><span><span className="block font-[680]">{nameOf(m.dayId)}</span><span className="label">{t.date(m.date)}</span></span><IconButton icon="kalender" className="mr-2" label={`${t.move.title(nameOf(m.dayId))}, ${t.date(m.date)}`} onClick={() => setMoving(m)} /></li>)}
          </ul>
        </section>
      )}
      {moved && <Toast key={`${moved.to}-${moved.name}`} message={moved.before ? t.move.moved(moved.name, weekdayOf(moved.to)) : t.move.movedWeekly(moved.name, weekdayOf(moved.to))} onDone={() => setMoved(null)}
        action={moved.before ? { label: t.move.undo, onClick: () => { void actions.restorePlan(moved.before!); setMoved(null) } } : undefined}
        second={moved.before && moved.weekday !== null ? { label: t.move.weekly, onClick: () => { void actions.moveWeekday(moved.weekday!, weekdayOf(moved.to)); setMoved({ ...moved, before: null }) } } : undefined} />}
      {moving && <MoveSheet {...moving} onClose={() => setMoving(null)} />}

      {blockFinished(program.blockStart, today) && (
        <section className="mx-5 mt-7 rounded-[18px] bg-surface p-5">
          <h2 className="title text-[19px]">{t.schema.blockTitle}</h2><p className="mt-1 mb-4 text-muted">{t.schema.blockText}</p>
          <div className="flex gap-2"><Button className="flex-1" onClick={() => void actions.renewBlock(true)}>{t.schema.blockRenew}</Button><Button className="flex-1" onClick={() => void actions.renewBlock(false)}>{t.schema.blockKeep}</Button></div>
        </section>
      )}

      <section className="mt-9 px-5">
        <h2 className="title text-[24px]">{t.schema.volume}</h2>
        <p className="mt-1 mb-4 text-[15px] text-muted">{t.schema.volumeHint}</p>
        <ul className="flex flex-col gap-3">
          {MUSCLES.map((m) => (
            <li key={m} className="grid grid-cols-[104px_1fr_34px] items-center gap-3 text-[15px]">
              <span>{t.muscle(m)}</span>
              <span className="relative h-2.5 rounded-full bg-surface" aria-hidden="true">
                {/* Doelgebied 10 tot 20 op een schaal tot 30 */}
                <span className="absolute inset-y-0 left-1/3 w-1/3 bg-body" />
                <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-2 ring-bg" style={{ left: `${Math.min(100, (volume[m] / 30) * 100)}%` }} />
              </span>
              <span className="text-right font-[680]">{num(Math.round(volume[m]))}<span className="sr-only">, {t.schema.status[volumeStatus(volume[m])]}</span></span>
            </li>
          ))}
        </ul>
        {low && <p className="mt-5 text-[15px]">{t.schema.volumeLow(low)}</p>}
        {high && <p className="mt-5 text-[15px]">{t.schema.volumeHigh(high)}</p>}
      </section>
    </main>
  )
}

/** De zeven dagen als knoppen; een stip betekent training, een vinkje gedaan. */
function DayStrip({ days, date }: { days: WeekDay[]; date: ISODate }) {
  const today = useToday()
  return (
    <ul className="mt-2 grid grid-cols-7 gap-px px-1.5" aria-label={t.schema.week}>
      {days.map((d) => {
        const on = d.date === date
        return (
          <li key={d.date}>
            <button type="button" aria-current={on ? 'date' : undefined} aria-label={`${t.date(d.date)}${d.status === 'gedaan' ? `, ${t.schema.done}` : d.dayId ? '' : `, ${t.schema.rest}`}`} onClick={() => go(`schema/${d.date}`, true)}
              className={`press flex min-h-[68px] w-full flex-col items-center justify-center rounded-[14px] ${on ? 'bg-ink text-bg' : d.date === today ? 'bg-raised' : ''}`}>
              <span className={`text-[13px] font-[650] ${on ? '' : 'text-muted'}`}>{t.weekdayShort(weekdayOf(d.date))}</span>
              <span className="title text-[19px]">{fromISO(d.date).getDate()}</span>
              <span className="mt-1 grid h-3 place-items-center">{d.status === 'gedaan' ? <Icon name="check" size={13} /> : d.dayId && <i className="size-1.5 rounded-full bg-current" />}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Dagplanning: alle oefeningen van één dag, met sets, herhalingen en gewicht. */
export function DayPlan({ date }: { date: ISODate }) {
  const { sessions } = useAppData()
  const today = useToday()
  const monday = weekStart(date)
  const { days } = useWeek(monday)
  const info = days.find((d) => d.date === date)!
  const session = sessions.find((s) => s.id === info.sessionId)
  const pick = (to: ISODate) => { view(weekStart(to), today); go(`schema/${to}`, true) }
  return (
    <main className="pt-safe pb-10">
      <Header mode="dag" monday={monday} onWeek={(step) => pick(addDays(date, step * 7))} onMode={() => { view(monday, today); go('schema') }} />
      <DayStrip days={days} date={date} />
      {session ? <DoneDay date={date} session={session} /> : info.dayId ? <PlannedDay key={info.dayId} date={date} dayId={info.dayId} open={info.open} /> : <RestDay date={date} />}
    </main>
  )
}

function DayTitle({ date, title, meta, picture }: { date: ISODate; title: string; meta: string; picture: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pt-7 pb-5">
      <div className="min-w-0"><p className="label mb-2">{t.date(date)}</p><h2 className={`display ${title.length > 14 ? 'text-[clamp(25px,7.4vw,32px)]' : 'text-[clamp(34px,10.5vw,46px)]'}`}>{title}</h2><p className="mt-3 text-muted">{meta}</p></div>
      {picture}
    </div>
  )
}

function DoneDay({ date, session }: { date: ISODate; session: Session }) {
  const sets = useSets({ sessionId: session.id })
  if (!sets) return null
  const items = session.entries.filter((e) => sets.some((s) => s.entryUid === e.uid && s.kind === 'werk'))
  const setsOf = (uid: string) => sets.filter((s) => s.entryUid === uid && s.kind === 'werk')
  return (
    <>
      <DayTitle date={date} title={t.dayTitle(dayOfSession(session))} meta={`${t.schema.done}, ${t.exercises(items.length)}`} picture={<BodyMap primary={[...new Set(items.map((e) => e.muscle))]} className="h-[112px] shrink-0" />} />
      <MuscleGroups items={items} setsOf={(e) => setsOf(e.uid).length} render={(e) => { const x = getExercise(e.exerciseId); return <ExerciseRow key={e.uid} exercise={x} meta={t.setsSummary(x, setsOf(e.uid))} onClick={() => go(`gewichten/${x.id}`)} trailing={<Icon name="forward" className="text-muted" />} /> }} />
      <div className="mt-5 px-5"><Button size="lg" onClick={() => go(`resultaat/${session.id}`)}>{t.today.viewResult}</Button></div>
    </>
  )
}

function RestDay({ date }: { date: ISODate }) {
  const { profile, program, sessions } = useAppData()
  const today = useToday()
  const plan = date < today ? [] : buildSchedule(program, profile.trainingDays, sessions, today, daysBetween(today, date) + 8, today)
  const movable = plan.filter((d) => d.status === 'gepland' && Math.abs(daysBetween(date, d.date)) <= 7)
  return (
    <div className="px-5">
      <h2 className="display pt-9 text-[clamp(38px,11.5vw,50px)]">{t.schema.restDay}</h2>
      <p className="mt-3 text-muted">{date < today ? t.schema.past : t.schema.restText}</p>
      {movable.length > 0 && <>
        <h3 className="title mt-9 mb-3 text-[19px]">{t.schema.planHere}</h3>
        <div className="flex flex-col gap-2">
          {movable.map((d) => <Button key={d.date} className="!justify-between min-h-14" onClick={() => void actions.moveDay(d.date, date)}><span className="text-left">{t.dayName(program.days.find((x) => x.id === d.dayId)!)}</span><span className="shrink-0 text-muted">{t.weekday(weekdayOf(d.date))} {t.dateShort(d.date)}</span></Button>)}
        </div>
      </>}
    </div>
  )
}

function PlannedDay({ date, dayId, open }: { date: ISODate; dayId: string; open: boolean }) {
  const { profile, program, prefs, active } = useAppData()
  const [editing, setEditing] = useState(false)
  const [sheet, setSheet] = useState<'verschuif' | 'toevoegen' | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const day = program.days.find((d) => d.id === dayId)!
  const { swapButton, swapToast } = useSwap(day)
  const minutes = dayMinutes(day, profile, prefs)
  const configOf = (p: PlannedExercise) => { const e = getExercise(p.onceId ?? p.exerciseId); return configFor(e, profile, prefs.find((x) => x.exerciseId === e.id)) }
  const inDay = day.exercises.map((p) => p.onceId ?? p.exerciseId)
  const advices = useAdvices(inDay)
  const today = useToday()
  // Alleen vandaag of een gemiste training, en nooit naast een andere lopende training.
  const loggable = active ? active.dayId === day.id : open || date === today
  const isDone = (uid: string) => active?.dayId === day.id && active.entries.some((x) => x.plannedUid === uid && x.status === 'klaar')
  const start = async () => { unlockAudio(); if (!active) await actions.startWorkout(day.id); go('training') }
  const opened = day.exercises.find((p) => p.uid === picked)

  return (
    <>
      <DayTitle date={date} title={t.dayTitle(day)} meta={`${open ? `${t.schema.open}, ` : ''}${t.exercises(day.exercises.length)}, ${t.minutes(minutes)}`} picture={<BodyMap primary={day.muscles} className="h-[112px] shrink-0" />} />
      {minutes > profile.maxMinutes && <p className="px-5 pb-4 text-[15px]">{t.schema.tooLong(minutes, profile.maxMinutes)}</p>}
      {day.shortages.length > 0 && <ul className="px-5 pb-4 text-[15px] text-muted">{day.shortages.map((s) => <li key={s.muscle}>{t.onboarding.shortage(s.muscle, s.found)}</li>)}</ul>}

      <MuscleGroups items={day.exercises} setsOf={(p) => configOf(p).sets} render={(p) => {
          const e = getExercise(p.onceId ?? p.exerciseId)
          const c = configOf(p)
          const i = day.exercises.indexOf(p)
          const advice = advices?.[e.id]
          return (
            <ExerciseRow key={p.uid} compact={editing} exercise={e} onClick={() => setPicked(p.uid)} meta={<>{t.exercise.plan(e, c.sets, c.repMin, c.repMax)}{advice?.weight != null && advice.weight > 0 && <span className="text-ink">, {t.weight(e, advice.weight)}</span>}{p.onceId && <span className="block">{t.today.once}</span>}{p.role === 'hoofd' && !p.onceId && e.type === 'samengesteld' && <span className="block">{t.exercise.main}</span>}</>}
              trailing={!editing && isDone(p.uid) ? <Icon name="check" /> : !editing ? swapButton(p.uid) : <span className="flex">
                <IconButton size={20} className="!w-11" icon="up" label={t.workout.moveUp(e.name)} disabled={i === 0} onClick={() => void actions.reorderInDay(day.id, i, -1)} />
                <IconButton size={20} className="!w-11" icon="down" label={t.workout.moveDown(e.name)} disabled={i === day.exercises.length - 1} onClick={() => void actions.reorderInDay(day.id, i, 1)} />
                <IconButton size={20} className="!w-11" icon="trash" label={`${t.remove}: ${e.name}`} disabled={day.exercises.length === 1} onClick={() => void actions.removeFromDay(day.id, p.uid)} />
              </span>} />
          )
        }} />
      <div className="mt-5 flex flex-col gap-2 px-5">
        <Button onClick={() => setEditing(!editing)}>{editing ? t.schema.editDone : t.schema.edit}</Button>
        <Button icon="plus" onClick={() => setSheet('toevoegen')}>{t.schema.add}</Button>
        <Button icon="kalender" onClick={() => setSheet('verschuif')}>{t.move.button}</Button>
        {!hasFixedDays(program.days) && program.queue[0] !== day.id && !active && <Button icon="up" onClick={() => void actions.promoteDay(day.id)}>{t.schema.first}</Button>}
        <Button variant="primary" size="lg" className="mt-2" onClick={() => void start()}>{active ? t.today.resume : t.schema.trainNow}</Button>
      </div>

      {swapToast}
      {sheet === 'verschuif' && <MoveSheet date={date} dayId={day.id} onClose={() => setSheet(null)} onMoved={(to) => (to ? go(`schema/${to}`, true) : undefined)} />}
      {sheet === 'toevoegen' && <AddExercise inDay={inDay} onClose={() => setSheet(null)} onAdd={(id) => { void actions.addToDay(day.id, id); setSheet(null) }} />}
      {opened && <ExerciseSheet exerciseId={opened.onceId ?? opened.exerciseId} dayId={day.id} plannedUid={opened.uid} log={loggable ? { dayId: day.id, uid: opened.uid } : undefined} inWorkout={inDay} onClose={() => setPicked(null)} />}
    </>
  )
}

function AddExercise({ inDay, onAdd, onClose }: { inDay: string[]; onAdd: (id: string) => void; onClose: () => void }) {
  const { profile, prefs } = useAppData()
  const [muscle, setMuscle] = useState<(typeof MUSCLES)[number]>('borst')
  const present = inDay.map(getExercise)
  const options = EXERCISES.filter((e) => groupOf(e.primary) === muscle && canDo(e, profile.equipment) && !prefs.find((p) => p.exerciseId === e.id)?.excluded && !inDay.includes(e.id))
    // Een beweging die er nog niet in zit eerst.
    .sort((a, b) => Number(present.some((x) => clashes(x.pattern, a.pattern))) - Number(present.some((x) => clashes(x.pattern, b.pattern))))
  return (
    <Sheet title={t.schema.addTitle} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t.onboarding.perMuscle}>
        {MUSCLES.map((m) => <button key={m} type="button" role="radio" aria-checked={m === muscle} onClick={() => setMuscle(m)} className={`press min-h-12 rounded-full px-4 text-[15px] font-[650] ${m === muscle ? 'bg-ink text-bg' : 'bg-raised'}`}>{t.muscle(m)}</button>)}
      </div>
      {options.length === 0 && <p className="text-muted">{t.schema.noneLeft}</p>}
      <ul className="-mx-5 flex flex-col gap-1">{options.map((e) => <ExerciseRow key={e.id} exercise={e} meta={(() => { const c = configFor(e, profile, prefs.find((p) => p.exerciseId === e.id)); return t.exercise.plan(e, c.sets, c.repMin, c.repMax) })()} onClick={() => onAdd(e.id)} trailing={<Icon name="plus" className="text-muted" />} />)}</ul>
    </Sheet>
  )
}
