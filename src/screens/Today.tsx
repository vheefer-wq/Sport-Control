import { useState } from 'react'
import { dayMinutes } from '../data/actions.ts'
import { getExercise } from '../data/exercises.ts'
import { actions, useAdvices, useAppData, useSets } from '../data/hooks.ts'
import { daysBetween, weekdayOf } from '../engine/dates.ts'
import { configFor } from '../engine/progression.ts'
import { buildSchedule, openTrainings } from '../engine/schedule.ts'
import { dayOfSession } from '../engine/session.ts'
import type { BodyPart } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { Button, IconButton } from '../ui/controls.tsx'
import { unlockAudio, useToday } from '../ui/device.ts'
import { FitTitle } from '../ui/FitTitle.tsx'
import { Icon } from '../ui/icons.tsx'
import { go } from '../ui/router.ts'
import { ExerciseRow, MuscleGroups } from './exerciseParts.tsx'
import { ExerciseSheet } from './ExerciseSheet.tsx'
import { MoveSheet } from './MoveSheet.tsx'
import { useSwap } from './useSwap.tsx'

export function Today() {
  const { profile, program, prefs, sessions, active } = useAppData()
  const [open, setOpen] = useState<string | null>(null)
  const [moving, setMoving] = useState<{ date: string; dayId: string } | null>(null)
  const today = useToday()
  const plan = buildSchedule(program, profile.trainingDays, sessions, today, 28, today)
  const doneToday = plan[0]?.status === 'gedaan' ? sessions.find((s) => s.id === plan[0]!.sessionId) : undefined
  const upcoming = plan.find((d) => d.status === 'gepland')
  const day = program.days.find((d) => d.id === (active?.dayId ?? upcoming?.dayId ?? program.queue[0])) ?? program.days[0]!
  const { swapButton, swapToast } = useSwap(day)
  const isToday = upcoming?.date === today

  const items = active
    ? active.entries.map((e) => ({ uid: e.uid, id: e.exerciseId, muscle: e.muscle, once: false, config: e.config, status: e.status }))
    : day.exercises.map((p) => {
      const id = p.onceId ?? p.exerciseId
      return { uid: p.uid, id, muscle: p.muscle, once: Boolean(p.onceId), config: configFor(getExercise(id), profile, prefs.find((x) => x.exerciseId === id)), status: 'open' as const }
    })
  const advices = useAdvices(items.map((i) => i.id))
  const primary = [...new Set(items.map((i) => getExercise(i.id).primary))] as BodyPart[]
  const secondary = [...new Set(items.flatMap((i) => getExercise(i.id).secondary))].filter((m) => !primary.includes(m))

  const logged = useSets({ sessionId: active?.id ?? 'geen' })

  const missed = active ? [] : openTrainings(program, sessions, today)

  const start = async (dayId = day.id) => {
    unlockAudio()
    if (!active) await actions.startWorkout(dayId)
    go('training')
  }

  const showsRest = !active && !isToday
  const whenNext = upcoming ? (daysBetween(today, upcoming.date) === 1 ? t.today.tomorrow : daysBetween(today, upcoming.date) < 7 ? t.weekday(weekdayOf(upcoming.date)) : t.dateShort(upcoming.date)) : t.today.next
  const title = active ? t.dayTitle(dayOfSession(active)) : doneToday ? t.today.done : showsRest ? t.today.rest : t.dayTitle(day)
  const meta = active
    ? t.today.busy(active.entries.filter((e) => e.status === 'klaar').length, active.entries.length)
    : showsRest ? t.today.restNext(whenNext, t.dayName(day)) : `${t.minutes(dayMinutes(day, profile, prefs))}, ${t.exercises(items.length)}`

  return (
    <main>
      <section className="relative flex min-h-[calc(100dvh-118px-var(--safe-bottom))] flex-col overflow-hidden">
        <p className="relative z-10 px-5 pt-[calc(16px+var(--safe-top))] text-[15px] font-[620]">{t.date(today)}</p>
        <div className="relative min-h-[200px] flex-1">
          <BodyMap primary={primary} secondary={secondary} className="absolute inset-x-0 top-3 mx-auto h-[calc(100%-4px)] max-w-full" />
        </div>
        <div className="relative px-5 pb-5">
          <FitTitle text={title} max={title.length > 14 ? 46 : 76} />
          <p className="mt-3 mb-5 text-[17px] text-muted">{doneToday && !active && <span className="block text-ink">{t.today.doneText(t.dayName(dayOfSession(doneToday)))}</span>}{meta}</p>
          {showsRest ? (
            <div className="flex flex-col gap-2">
              {doneToday && <Button size="lg" onClick={() => go(`resultaat/${doneToday.id}`)}>{t.today.viewResult}</Button>}
              <Button size={doneToday ? 'md' : 'lg'} variant={doneToday ? 'quiet' : 'secondary'} onClick={() => void start()}>{t.today.trainAnyway}</Button>
            </div>
          ) : (
            <>
              <Button variant="primary" size="lg" onClick={() => void start()}>{active ? t.today.resume : t.today.start}</Button>
              {!active && <Button variant="quiet" icon="kalender" className="mt-1 w-full" onClick={() => setMoving({ date: today, dayId: day.id })}>{t.move.button}</Button>}
            </>
          )}
        </div>
      </section>

      {missed.length > 0 && (
        <section className="px-5 pb-7">
          <h2 className="title mb-2 text-[19px]">{t.today.openTitle}</h2>
          <ul>
            {missed.map((m) => {
              const name = t.dayName(program.days.find((d) => d.id === m.dayId)!)
              return (
                <li key={m.date} className="flex min-h-[64px] items-center justify-between gap-4">
                  <span className="min-w-0"><span className="block font-[680]">{name}</span><span className="label">{t.weekday(weekdayOf(m.date))}</span></span>
                  <span className="flex shrink-0 gap-1"><IconButton icon="kalender" label={t.move.title(name)} onClick={() => setMoving(m)} /><Button aria-label={t.today.openLabel(name)} onClick={() => void start(m.dayId)}>{t.today.openStart}</Button></span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-label={t.dayName(day)} className="pb-8">
        {showsRest && <h2 className="title px-5 pt-3 pb-4 text-[24px]">{t.dayName(day)}<span className="label ml-3">{t.minutes(dayMinutes(day, profile, prefs))}</span></h2>}
        <MuscleGroups items={items} setsOf={(item) => item.config.sets} render={(item) => {
            const e = getExercise(item.id)
            const advice = advices?.[item.id]
            const showWeight = advice?.weight != null && (advice.weight > 0 || e.weightMode !== 'lichaam')
            return (
              <ExerciseRow key={item.uid} exercise={e} onClick={() => setOpen(item.uid)} label={`${e.name}, ${t.exercise.plan(e, item.config.sets, item.config.repMin, item.config.repMax)}`}
                trailing={active ? item.status === 'klaar' && <Icon name="check" /> : swapButton(item.uid)}
                meta={item.status === 'klaar' && logged ? <span className="text-ink">{t.setsSummary(e, logged.filter((s) => s.entryUid === item.uid && s.kind === 'werk'))}</span> : <>{t.exercise.plan(e, item.config.sets, item.config.repMin, item.config.repMax)}{showWeight && <span className="text-ink">, {t.weight(e, advice!.weight!)}</span>}{item.once && <span className="block">{t.today.once}</span>}{item.status === 'overgeslagen' && <span className="block">{t.workout.skipped}</span>}</>} />
            )
          }} />
      </section>
      {swapToast}
      {moving && <MoveSheet {...moving} onClose={() => setMoving(null)} />}
      {open && (() => {
        const item = items.find((i) => i.uid === open)
        return item && <ExerciseSheet exerciseId={item.id} dayId={active ? undefined : day.id} plannedUid={active ? undefined : item.uid} log={{ dayId: active?.dayId ?? day.id, uid: item.uid }} inWorkout={items.map((i) => i.id)} onClose={() => setOpen(null)} />
      })()}
    </main>
  )
}
