import { useState } from 'react'
import { dayMinutes } from '../data/actions.ts'
import { EXERCISES, getExercise } from '../data/exercises.ts'
import { actions, useAppData } from '../data/hooks.ts'
import { addDays, daysBetween, fromISO, weekdayOf } from '../engine/dates.ts'
import { canDo, clashes } from '../engine/generator.ts'
import { configFor } from '../engine/progression.ts'
import { blockFinished, buildSchedule, hasFixedDays, openTrainings } from '../engine/schedule.ts'
import { dayOfSession } from '../engine/session.ts'
import { plannedWeeklySets, volumeStatus } from '../engine/stats.ts'
import { groupOf, MUSCLES, type PlannedExercise, type ISODate } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { bestView, BodyMap } from '../ui/BodyMap.tsx'
import { Button, IconButton, Sheet, SubHeader } from '../ui/controls.tsx'
import { unlockAudio, useToday } from '../ui/device.ts'
import { Icon } from '../ui/icons.tsx'
import { back, go } from '../ui/router.ts'
import { ExerciseRow, MuscleGroups } from './exerciseParts.tsx'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { MoveSheet } from './MoveSheet.tsx'
import { useSwap } from './useSwap.tsx'

export function Schema() {
  const { profile, program, prefs, sessions, active } = useAppData()
  const today = useToday()
  // Het rooster begint altijd bij vandaag, ook als de app na middernacht open blijft.
  const [offset, setOffset] = useState(0)
  const [moving, setMoving] = useState<{ date: ISODate; dayId: string } | null>(null)
  const from = addDays(today, offset * 7)
  const days = buildSchedule(program, profile.trainingDays, sessions, from, 7, today)
  const missed = offset === 0 && !active ? openTrainings(program, sessions, today) : []
  const shifted = Object.keys(program.dayOverrides).some((date) => date >= today)
  const setsFor = (id: string) => configFor(getExercise(id), profile, prefs.find((p) => p.exerciseId === id)).sets
  const volume = plannedWeeklySets(program, profile.trainingDays.length, getExercise, setsFor)
  // Wat je bewust niet kiest, is geen waarschuwing waard.
  const planned = new Set(program.days.flatMap((d) => d.muscles))
  const names = (status: string) => MUSCLES.filter((m) => (planned.has(m) || !hasFixedDays(program.days)) && volumeStatus(volume[m]) === status).map((m) => t.muscle(m).toLowerCase()).join(', ')
  const low = names('veel-te-laag')
  const high = names('veel-te-hoog')

  return (
    <main className="pt-safe pb-8">
      <header className="flex items-end justify-between px-5 pt-5 pb-3">
        <h1 className="display text-[44px]">{t.schema.title}</h1>
      </header>
      <div className="flex items-center justify-between pr-2 pl-5">
        <h2 className="title text-[18px]" aria-live="polite">{offset === 0 ? t.schema.fromToday : t.schema.range(from, addDays(from, 6))}</h2>
        <div><IconButton className="!inline-grid" icon="back" label={t.schema.previous} onClick={() => setOffset(offset - 1)} /><IconButton className="!inline-grid" icon="forward" label={t.schema.following} disabled={offset >= 8} onClick={() => setOffset(offset + 1)} /></div>
      </div>
      <ul>
        {days.map((d) => {
          const session = sessions.find((s) => s.id === d.sessionId)
          const day = program.days.find((x) => x.id === d.dayId)
          const isToday = d.date === today
          const name = session ? t.dayName(dayOfSession(session)) : day ? t.dayName(day) : t.schema.rest
          return (
            <li key={d.date} className={`flex items-center ${isToday ? 'bg-raised' : ''}`}>
              <button type="button" onClick={() => go(session ? `resultaat/${session.id}` : `schema/${d.date}`)} aria-label={`${t.date(d.date)}, ${name}${session ? `, ${t.schema.done}` : ''}`}
                className="press flex min-h-[70px] min-w-0 flex-1 items-center gap-4 pr-2 pl-5 text-left">
                <span className="w-11 shrink-0"><span className={`title block text-[18px] ${isToday ? '' : 'text-muted'}`}>{t.weekdayShort(weekdayOf(d.date))}</span><span className="label">{fromISO(d.date).getDate()}</span></span>
                <span className="min-w-0 flex-1">
                  {d.status === 'rust' ? <span className="text-muted">{name}</span> : <><span className={`title block ${name.length > 14 ? 'text-[19px]' : 'text-[23px]'}`}>{name}</span><span className="label">{session ? t.schema.done : day && `${t.exercises(day.exercises.length)}, ${t.minutes(dayMinutes(day, profile, prefs))}`}</span></>}
                </span>
                {session ? <span className="grid size-9 place-items-center rounded-full bg-ink text-bg"><Icon name="check" size={20} /></span> : day && <BodyMap primary={day.muscles} view={day.kind === 'eigen' ? bestView(day.muscles) : day.kind === 'pull' ? 'achter' : 'voor'} className="h-[60px]" label="" />}
              </button>
              {day && !session && !(active && isToday) ? <IconButton icon="kalender" className="mr-2" label={`${t.move.title(name)}, ${t.date(d.date)}`} onClick={() => setMoving({ date: d.date, dayId: day.id })} /> : <span className="w-14 shrink-0" />}
            </li>
          )
        })}
      </ul>
      {shifted && <Button variant="quiet" icon="undo" className="mx-2 mt-1" onClick={() => void actions.resetMoves()}>{t.move.reset}</Button>}
      {missed.length > 0 && (
        <section className="mt-7 pl-5">
          <h2 className="title text-[19px]">{t.today.openTitle}</h2>
          <ul>
            {missed.map((m) => {
              const name = t.dayName(program.days.find((d) => d.id === m.dayId)!)
              return <li key={m.date} className="flex min-h-[64px] items-center justify-between"><span><span className="block font-[680]">{name}</span><span className="label">{t.weekday(weekdayOf(m.date))}</span></span><IconButton icon="kalender" className="mr-2" label={`${t.move.title(name)}, ${t.date(m.date)}`} onClick={() => setMoving(m)} /></li>
            })}
          </ul>
        </section>
      )}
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

export function DayScreen({ date }: { date: ISODate }) {
  const { profile, program, prefs, sessions, active } = useAppData()
  const today = useToday()
  const [editing, setEditing] = useState(false)
  const [sheet, setSheet] = useState<'verschuif' | 'toevoegen' | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const horizon = Math.max(14, daysBetween(today, date) + 8)
  const plan = buildSchedule(program, profile.trainingDays, sessions, today, horizon, today)
  const info = plan.find((d) => d.date === date)
  const day = program.days.find((d) => d.id === info?.dayId)
  const { swapButton, swapToast } = useSwap(day)
  const leave = () => back('schema')

  if (!day) {
    const movable = date >= today ? plan.filter((d) => d.status === 'gepland' && Math.abs(daysBetween(date, d.date)) <= 7) : []
    return (
      <main className="pb-8">
        <SubHeader title={t.date(date)} onBack={leave} />
        <div className="px-5">
          <h1 className="display pt-6 text-[56px]">{t.schema.restDay}</h1>
          <p className="mt-3 text-muted">{date < today ? t.schema.past : t.schema.restText}</p>
          {movable.length > 0 && <>
            <h2 className="title mt-9 mb-3 text-[19px]">{t.schema.planHere}</h2>
            <div className="flex flex-col gap-2">
              {movable.map((d) => <Button key={d.date} className="!justify-between min-h-14" onClick={() => void actions.moveDay(d.date, date)}><span>{t.dayName(program.days.find((x) => x.id === d.dayId)!)}</span><span className="text-muted">{t.weekday(weekdayOf(d.date))} {t.dateShort(d.date)}</span></Button>)}
            </div>
          </>}
        </div>
      </main>
    )
  }

  const minutes = dayMinutes(day, profile, prefs)
  const configOf = (p: PlannedExercise) => { const e = getExercise(p.onceId ?? p.exerciseId); return configFor(e, profile, prefs.find((x) => x.exerciseId === e.id)) }
  const inDay = day.exercises.map((p) => p.onceId ?? p.exerciseId)
  const start = async () => { unlockAudio(); if (!active) await actions.startWorkout(day.id); go('training') }
  const opened = day.exercises.find((p) => p.uid === open)

  return (
    <main className="pb-10">
      <SubHeader title={t.date(date)} onBack={leave} action={<Button variant="quiet" onClick={() => setEditing(!editing)}>{editing ? t.done : t.schema.edit}</Button>} />
      <div className="flex items-end justify-between gap-3 px-5 pt-3 pb-5">
        <div><h1 className={`display ${t.dayName(day).length > 14 ? 'text-[clamp(25px,7.4vw,32px)]' : 'text-[clamp(38px,11.5vw,50px)]'}`}>{t.dayTitle(day)}</h1><p className="mt-3 text-muted">{t.exercises(day.exercises.length)}, {t.minutes(minutes)}</p></div>
        <BodyMap primary={day.muscles} className="h-[128px] shrink-0" />
      </div>
      {minutes > profile.maxMinutes && <p className="px-5 pb-4 text-[15px]">{t.schema.tooLong(minutes, profile.maxMinutes)}</p>}
      {day.shortages.length > 0 && <ul className="px-5 pb-4 text-[15px] text-muted">{day.shortages.map((s) => <li key={s.muscle}>{t.onboarding.shortage(s.muscle, s.found)}</li>)}</ul>}

      <MuscleGroups items={day.exercises} setsOf={(p) => configOf(p).sets} render={(p) => {
          const e = getExercise(p.onceId ?? p.exerciseId)
          const c = configOf(p)
          const i = day.exercises.indexOf(p)
          return (
            <ExerciseRow key={p.uid} compact={editing} exercise={e} onClick={() => setOpen(p.uid)} meta={<>{t.exercise.plan(e, c.sets, c.repMin, c.repMax)}{p.onceId && <span className="block">{t.today.once}</span>}{p.role === 'hoofd' && !p.onceId && e.type === 'samengesteld' && <span className="block">{t.exercise.main}</span>}</>}
              trailing={!editing ? swapButton(p.uid) : <span className="flex">
                <IconButton size={20} className="!w-11" icon="up" label={t.workout.moveUp(e.name)} disabled={i === 0} onClick={() => void actions.reorderInDay(day.id, i, -1)} />
                <IconButton size={20} className="!w-11" icon="down" label={t.workout.moveDown(e.name)} disabled={i === day.exercises.length - 1} onClick={() => void actions.reorderInDay(day.id, i, 1)} />
                <IconButton size={20} className="!w-11" icon="trash" label={`${t.remove}: ${e.name}`} disabled={day.exercises.length === 1} onClick={() => void actions.removeFromDay(day.id, p.uid)} />
              </span>} />
          )
        }} />
      <div className="mt-5 flex flex-col gap-2 px-5">
        <Button icon="plus" onClick={() => setSheet('toevoegen')}>{t.schema.add}</Button>
        <Button icon="kalender" onClick={() => setSheet('verschuif')}>{t.move.button}</Button>
        {!hasFixedDays(program.days) && program.queue[0] !== day.id && !active && <Button icon="up" onClick={() => void actions.promoteDay(day.id).then(leave)}>{t.schema.first}</Button>}
        <Button variant="primary" size="lg" className="mt-2" onClick={() => void start()}>{active ? t.today.resume : t.schema.trainNow}</Button>
      </div>

      {swapToast}
      {sheet === 'verschuif' && <MoveSheet date={date} dayId={day.id} onClose={() => setSheet(null)} onMoved={(to) => (to ? go(`schema/${to}`, true) : leave())} />}
      {sheet === 'toevoegen' && <AddExercise inDay={inDay} onClose={() => setSheet(null)} onAdd={(id) => { void actions.addToDay(day.id, id); setSheet(null) }} />}
      {opened && <ExerciseSheet exerciseId={opened.onceId ?? opened.exerciseId} dayId={day.id} plannedUid={opened.uid} inWorkout={inDay} onClose={() => setOpen(null)} />}
    </main>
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
