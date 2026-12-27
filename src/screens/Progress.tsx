import { useState } from 'react'
import { getExercise, hasExercise } from '../data/exercises.ts'
import { useAppData, useSets } from '../data/hooks.ts'
import { addDays, fromISO, toISO, weekStart } from '../engine/dates.ts'
import { mainInsight, progressSeries, recordsOf, setsPerMuscle, toExerciseSessions, trainingsPerWeek, VOLUME_TARGET } from '../engine/stats.ts'
import { MUSCLES, type Exercise, type SetLog } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { LineChart, Sparkline, WeekBars } from '../ui/Charts.tsx'
import { Segmented, SubHeader } from '../ui/controls.tsx'
import { useToday } from '../ui/device.ts'
import { FitTitle } from '../ui/FitTitle.tsx'
import { back, go } from '../ui/router.ts'

type Period = keyof typeof t.progress.periods
const DAYS: Record<Period, number | null> = { '4w': 28, '3m': 91, '1j': 365, alles: null }
const PERIODS = (Object.keys(DAYS) as Period[]).map((value) => ({ value, label: t.progress.periods[value] }))
/** Onthoudt de keuze bij wisselen tussen overzicht en oefening. */
let remembered: Period = '3m'

function usePeriod() {
  const [period, set] = useState<Period>(remembered)
  const today = useToday()
  const length = DAYS[period]
  const from = length === null ? 0 : fromISO(addDays(today, -length)).getTime()
  return { period, from, setPeriod: (p: Period) => { remembered = p; set(p) } }
}

const chartValues = (e: Exercise, points: ReturnType<typeof progressSeries>) =>
  e.weightMode === 'lichaam' && points.every((p) => p.weight === 0) ? points.map((p) => p.reps) : points.map((p) => p.weight)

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

      <section className="mt-11">
        <h2 className="title px-5 text-[24px]">{t.progress.exercises}</h2>
        {histories.length === 0 && <p className="mt-2 px-5 text-muted">{t.progress.none}</p>}
        <ul className="mt-2">
          {histories.map(({ exercise, history }) => {
            const points = progressSeries(exercise, history)
            return (
              <li key={exercise.id}>
                <button type="button" onClick={() => go(`voortgang/${exercise.id}`)} className="press flex min-h-[68px] w-full items-center gap-4 px-5 text-left">
                  <span className="min-w-0 flex-1"><span className="block font-[680]">{exercise.name}</span><span className="label">{t.progress.times(history.length)}</span></span>
                  <Sparkline values={chartValues(exercise, points)} />
                  <span className="title w-[84px] shrink-0 text-right text-[17px]">{points.at(-1)!.weight > 0 ? t.weight(exercise, points.at(-1)!.weight) : `${Math.max(...history.at(-1)!.sets.map((s) => s.reps))} ${exercise.metric === 'seconden' ? 's' : 'x'}`}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}

export function ExerciseProgress({ id }: { id: string }) {
  const { sessions } = useAppData()
  const sets = useSets({ exerciseId: id })
  const { period, from, setPeriod } = usePeriod()
  if (!sets || !hasExercise(id)) return null
  const e = getExercise(id)
  const history = toExerciseSessions(sets, sessions)
  const visible = history.filter((h) => h.date >= from)
  const points = progressSeries(e, visible)
  const records = recordsOf(e, sets)
  const byReps = e.weightMode === 'lichaam' && points.every((p) => p.weight === 0)
  const time = e.metric === 'seconden'
  const label = byReps ? (time ? t.progress.chartSeconds : t.progress.chartReps) : e.weightMode === 'band' ? t.progress.chartBand : t.progress.chartWeight
  const unit = byReps ? (time ? ' s' : '') : e.weightMode === 'band' ? '' : ' kg'
  const showE1rm = points.filter((p) => p.e1rm !== null).length >= 2
  const rows: [string, string | null][] = [
    [e.weightMode === 'band' ? t.progress.maxBand : t.progress.maxWeight, records.weight === null ? null : t.weight(e, records.weight)],
    [t.progress.maxE1rm, records.e1rm === null ? null : `${t.whole(records.e1rm)} kg`],
    [time ? t.progress.maxTime : t.progress.maxReps, records.reps === null ? null : `${records.reps}${time ? ' s' : ''}`],
  ]
  return (
    <main className="pb-10">
      <SubHeader onBack={() => back('voortgang')} title={t.muscle(e.primary)} />
      <div className="px-5">
        <FitTitle max={44} className="pt-3" text={e.name} />
        {sets.length === 0 ? <p className="mt-5 text-muted">{t.progress.noSets}</p> : <>
          <div className="mt-6 mb-7"><Segmented label={t.progress.periodLabel} options={PERIODS} value={period} onChange={setPeriod} /></div>
          {points.length >= 2 ? (
            <LineChart key={period} dates={points.map((p) => p.date)} unit={unit} dateLabel={(d) => t.dateShort(toISO(d))} hint={t.progress.chartHint}
              label={t.progress.chartLabel(label, `${num(chartValues(e, points)[0]!)}${unit}`, `${num(chartValues(e, points).at(-1)!)}${unit}`)}
              series={[{ label, values: chartValues(e, points) }, ...(showE1rm ? [{ label: t.progress.chartE1rm, values: points.map((p) => p.e1rm), dashed: true }] : [])]} />
          ) : <p className="text-muted">{t.progress.chartFew}</p>}
          <h2 className="title mt-10 text-[24px]">{t.progress.records}</h2>
          <dl className="mt-3 flex flex-col gap-3">
            {rows.map(([name, value]) => value && <div key={name} className="flex items-baseline justify-between"><dt>{name}</dt><dd className="display text-[28px] text-accent">{value}</dd></div>)}
          </dl>
          <h2 className="title mt-10 text-[24px]">{t.progress.history}</h2>
          <ul className="mt-2">
            {[...history].reverse().map((h) => (
              <li key={h.sessionId} className="flex min-h-[54px] items-center justify-between gap-4"><span className="label shrink-0">{t.dateYear(toISO(h.date))}{h.light && <span className="block">{t.progress.light}</span>}</span><span className="text-right font-[620]">{t.setsSummary(e, h.sets)}</span></li>
            ))}
          </ul>
        </>}
      </div>
    </main>
  )
}
