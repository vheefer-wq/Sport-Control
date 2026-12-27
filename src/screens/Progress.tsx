import { getExercise } from '../data/exercises.ts'
import { useAppData, useSets } from '../data/hooks.ts'
import { fromISO, toISO, weekStart } from '../engine/dates.ts'
import { mainInsight, setsPerMuscle, toExerciseSessions, trainingsPerWeek, VOLUME_TARGET } from '../engine/stats.ts'
import { MUSCLES, type SetLog } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { WeekBars } from '../ui/Charts.tsx'
import { Button, Segmented } from '../ui/controls.tsx'
import { useToday } from '../ui/device.ts'
import { FitTitle } from '../ui/FitTitle.tsx'
import { Icon } from '../ui/icons.tsx'
import { go } from '../ui/router.ts'
import { PERIODS, usePeriod } from './usePeriod.ts'

export function Progress() {
  const { profile, sessions } = useAppData()
  const sets = useSets()
  const { period, from, setPeriod } = usePeriod()
  const today = useToday()
  if (!sets) return null

  const done = sessions.filter((s) => s.finishedAt !== null)
  const finished = new Set(done.map((s) => s.id))
  const inPeriod = sets.filter((s) => s.kind === 'werk' && finished.has(s.sessionId) && s.doneAt >= from)
  const byExercise = new Map<string, SetLog[]>()
  for (const s of inPeriod) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s])
  const histories = [...byExercise].map(([id, list]) => ({ exercise: getExercise(id), history: toExerciseSessions(list, sessions) })).sort((a, b) => b.history.length - a.history.length || a.exercise.name.localeCompare(b.exercise.name))
  const periodSessions = done.filter((s) => s.startedAt >= from)
  const insight = mainInsight(histories, periodSessions.length)

  const monday = fromISO(weekStart(today)).setHours(0, 0, 0, 0)
  const week = setsPerMuscle(sets.filter((s) => s.kind === 'werk' && s.doneAt >= monday).map((s) => ({ exercise: getExercise(s.exerciseId), sets: 1 })))
  const full = MUSCLES.filter((m) => week[m] >= VOLUME_TARGET.min)
  const some = MUSCLES.filter((m) => week[m] > 0 && week[m] < VOLUME_TARGET.min)
  const firstDate = done[0] ? toISO(done[0].startedAt) : today
  const barsFrom = from === 0 || toISO(from) < firstDate ? firstDate : toISO(from)
  const weeks = trainingsPerWeek(done, barsFrom, today)

  return (
    <main className="pt-safe pb-10">
      <header className="px-5 pt-5">
        <p className="label">{t.progress.title}</p>
        <FitTitle max={48} className="mt-4" text={t.progress.insight(insight, (id) => getExercise(id).name)} />
        <p className="mt-4 text-muted">{t.progress.insightHint(insight)}</p>
        <div className="mt-6"><Segmented label={t.progress.periodLabel} options={PERIODS} value={period} onChange={setPeriod} /></div>
      </header>

      <section className="mt-10 px-5">
        <h2 className="title text-[24px]">{t.progress.muscles}</h2>
        <p className="mt-1 text-[15px] text-muted">{t.progress.musclesHint}</p>
        <div className="mt-5 flex items-center gap-4">
          <BodyMap primary={full} secondary={some} className="min-w-0 flex-1" />
          <ul className="w-[136px] shrink-0 text-[14px]">
            {MUSCLES.map((m) => <li key={m} className="flex justify-between py-[3px]"><span className={week[m] ? '' : 'text-muted'}>{t.muscle(m)}</span><span className="font-[680]">{num(week[m])}</span></li>)}
          </ul>
        </div>
        <div className="label mt-3 flex gap-5"><span className="flex items-center gap-2"><i className="size-3 rounded-[3px] bg-accent" />{t.progress.legendFull}</span><span className="flex items-center gap-2"><i className="size-3 rounded-[3px] bg-accent-dim" />{t.progress.legendDim}</span></div>
      </section>

      {done.length > 0 && <section className="mt-11 px-5">
        <h2 className="title mb-4 text-[24px]">{t.progress.perWeek}</h2>
        <WeekBars key={period} data={weeks} planned={profile.trainingDays.length} plannedLabel={t.progress.planned(profile.trainingDays.length)} describe={t.progress.weekBar} startLabel={t.dateShort(weeks[0]!.week)} endLabel={weeks.length > 1 ? t.dateShort(weeks.at(-1)!.week) : ''} />
      </section>}

      <div className="mt-11 px-5"><Button className="min-h-14 w-full !justify-between" onClick={() => go('gewichten')}>{t.weights.perExercise}<Icon name="forward" className="text-muted" /></Button></div>
    </main>
  )
}
