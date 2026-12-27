import { getExercise, hasExercise } from '../data/exercises.ts'
import { useAdvices, useAppData, useSets } from '../data/hooks.ts'
import { toISO } from '../engine/dates.ts'
import { growthOf, progressSeries, recordsOf, toExerciseSessions } from '../engine/stats.ts'
import { groupOf, MUSCLES, type Exercise } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { LineChart, Sparkline } from '../ui/Charts.tsx'
import { Segmented, SubHeader } from '../ui/controls.tsx'
import { FitTitle } from '../ui/FitTitle.tsx'
import { back, go } from '../ui/router.ts'
import { PERIODS, usePeriod } from './usePeriod.ts'

const chartValues = (e: Exercise, points: ReturnType<typeof progressSeries>) =>
  e.weightMode === 'lichaam' && points.every((p) => p.weight === 0) ? points.map((p) => p.reps) : points.map((p) => p.weight)

/** Groei per oefening. Alles uit het schema staat er, ook wat nog niet gedaan is. */
export function Weights() {
  const { program, prefs, sessions } = useAppData()
  const sets = useSets()
  const { from, period, setPeriod } = usePeriod()
  if (!sets) return null

  const finished = new Set(sessions.filter((s) => s.finishedAt !== null).map((s) => s.id))
  const done = sets.filter((s) => s.kind === 'werk' && finished.has(s.sessionId) && s.doneAt >= from)
  const ids = [...new Set([...program.days.flatMap((d) => d.exercises.map((p) => p.exerciseId)), ...done.map((s) => s.exerciseId)])].filter(hasExercise)
  const rows = ids.map((id) => {
    const exercise = getExercise(id)
    return { exercise, growth: growthOf(exercise, toExerciseSessions(done.filter((s) => s.exerciseId === id), sessions)) }
  })
  const measured = rows.filter((r) => r.growth && r.growth.times > 1)
  const up = measured.filter((r) => r.growth!.delta > 0).length

  return (
    <main className="pt-safe pb-10">
      <header className="px-5 pt-5">
        <p className="label">{t.weights.title}</p>
        <FitTitle max={48} className="mt-4" text={t.weights.headline(up, measured.length)} />
        <p className="mt-4 text-muted">{t.weights.hint(measured.length)}</p>
        <div className="mt-6"><Segmented label={t.progress.periodLabel} options={PERIODS} value={period} onChange={setPeriod} /></div>
      </header>
      {MUSCLES.map((m) => {
        const list = rows.filter((r) => groupOf(r.exercise.primary) === m)
        return list.length > 0 && (
          <section key={m} className="mt-9" aria-label={t.muscle(m)}>
            <h2 className="title px-5 text-[24px]">{t.muscle(m)}</h2>
            <ul className="mt-1">
              {list.map(({ exercise: e, growth: g }) => {
                const start = prefs.find((p) => p.exerciseId === e.id)?.startWeight
                return (
                  <li key={e.id}>
                    <button type="button" onClick={() => go(`gewichten/${e.id}`)} className="press flex min-h-[72px] w-full items-center gap-3 px-5 py-2 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block font-[680]">{e.name}</span>
                        <span className="label block">{!g ? t.weights.notYet : g.times > 1 ? t.weights.fromTo(e, g) : t.progress.times(1)}</span>
                      </span>
                      {g && <Sparkline values={g.values} />}
                      <span className="w-[86px] shrink-0 text-right">
                        {g && g.times > 1
                          ? <><span className={`title block text-[18px] ${g.delta > 0 ? '' : 'text-muted'}`}>{t.weights.delta(e, g)}</span>{g.percent !== null && g.delta !== 0 && <span className="label">{t.weights.percent(g.percent)}</span>}</>
                          : (g || start) && <span className="title block text-[17px]">{g ? t.weights.value(e, g.unit, g.to) : t.weight(e, start!)}</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </main>
  )
}

export function ExerciseProgress({ id }: { id: string }) {
  const { sessions } = useAppData()
  const sets = useSets({ exerciseId: id })
  const { period, from, setPeriod } = usePeriod()
  const advice = useAdvices(hasExercise(id) ? [id] : [])
  if (!sets || !hasExercise(id)) return null
  const e = getExercise(id)
  const history = toExerciseSessions(sets, sessions)
  const visible = history.filter((h) => h.date >= from)
  const points = progressSeries(e, visible)
  const records = recordsOf(e, sets)
  const growth = growthOf(e, visible)
  const next = advice?.[id]?.weight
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
      <SubHeader onBack={() => back('gewichten')} title={t.muscle(e.primary)} />
      <div className="px-5">
        <FitTitle max={44} className="pt-3" text={e.name} />
        {sets.length === 0 ? <p className="mt-5 text-muted">{t.progress.noSets}</p> : <>
          <div className="mt-6 mb-7"><Segmented label={t.progress.periodLabel} options={PERIODS} value={period} onChange={setPeriod} /></div>
          {growth && (
            <dl className="mb-7 grid grid-cols-[auto_auto_auto] justify-between gap-x-3">
              {([[t.weights.start, t.weights.value(e, growth.unit, growth.from)], [t.weights.now, t.weights.value(e, growth.unit, growth.to)], ...(growth.times > 1 ? [[t.weights.growth, t.weights.delta(e, growth)]] : [])] as [string, string][]).map(([name, value]) => (
                <div key={name}><dt className="label">{name}</dt><dd className="title mt-1 text-[21px]">{value}</dd>{name === t.weights.growth && growth.percent !== null && growth.delta !== 0 && <dd className="label">{t.weights.percent(growth.percent)}</dd>}</div>
              ))}
            </dl>
          )}
          {points.length >= 2 ? (
            <LineChart key={period} dates={points.map((p) => p.date)} unit={unit} dateLabel={(d) => t.dateShort(toISO(d))} hint={t.progress.chartHint}
              label={t.progress.chartLabel(label, `${num(chartValues(e, points)[0]!)}${unit}`, `${num(chartValues(e, points).at(-1)!)}${unit}`)}
              series={[{ label, values: chartValues(e, points) }, ...(showE1rm ? [{ label: t.progress.chartE1rm, values: points.map((p) => p.e1rm), dashed: true }] : [])]} />
          ) : <p className="text-muted">{t.progress.chartFew}</p>}
          {next != null && next > 0 && <p className="mt-6 flex items-baseline justify-between"><span>{t.weights.next}</span><span className="title text-[21px]">{t.weight(e, next)}</span></p>}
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
