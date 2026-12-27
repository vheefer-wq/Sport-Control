import { dayOfSession } from '../engine/session.ts'
import { getExercise } from '../data/exercises.ts'
import { useAdvices, useAppData, useSets } from '../data/hooks.ts'
import { toISO } from '../engine/dates.ts'
import { newRecord, recordsOf, sessionVolume } from '../engine/stats.ts'
import type { BodyPart } from '../engine/types.ts'
import { estimate1RM } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { Button, SubHeader } from '../ui/controls.tsx'
import { back, go } from '../ui/router.ts'
import { SetsByEntry } from './Workout.tsx'

export function Summary({ sessionId }: { sessionId: string }) {
  const { sessions } = useAppData()
  const all = useSets()
  const session = sessions.find((s) => s.id === sessionId)
  const mine = all?.filter((s) => s.sessionId === sessionId) ?? []
  const work = mine.filter((s) => s.kind === 'werk')
  const ids = [...new Set(work.map((s) => s.exerciseId))]
  const advices = useAdvices(ids)
  if (!session || !all) return null

  const starts = new Map(sessions.map((s) => [s.id, s.startedAt]))
  const earlier = all.filter((s) => (starts.get(s.sessionId) ?? 0) < session.startedAt)
  const latest = sessions.at(-1)?.id === session.id
  const records = ids.flatMap((id) => {
    const e = getExercise(id)
    const before = earlier.filter((s) => s.exerciseId === id)
    const broken = work.filter((s) => s.exerciseId === id).map((s) => ({ s, kind: newRecord(e, before, s) })).filter((r) => r.kind !== null)
    const top = broken.find((r) => r.kind === 'gewicht') ? broken.filter((r) => r.kind === 'gewicht').sort((a, b) => b.s.weight - a.s.weight)[0]
      : broken.sort((a, b) => (estimate1RM(e, b.s.weight, b.s.reps) ?? b.s.reps) - (estimate1RM(e, a.s.weight, a.s.reps) ?? a.s.reps))[0]
    if (!top?.kind) return []
    const old = recordsOf(e, before)
    const was = top.kind === 'gewicht' ? t.weight(e, old.weight ?? 0) : t.workout.recordValue(e, top.kind, 0, old.reps ?? 0, old.e1rm)
    return [{ e, kind: top.kind, value: t.workout.recordValue(e, top.kind, top.s.weight, top.s.reps, estimate1RM(e, top.s.weight, top.s.reps)), was }]
  })
  const up = latest ? ids.flatMap((id) => (advices?.[id]?.kind === 'omhoog' ? [{ e: getExercise(id), a: advices[id]! }] : [])) : []
  const isFirst = earlier.length === 0
  const primary = [...new Set(ids.map((id) => getExercise(id).primary))] as BodyPart[]
  const secondary = [...new Set(ids.flatMap((id) => getExercise(id).secondary))].filter((m) => !primary.includes(m))
  const minutes = Math.max(1, Math.round(((session.finishedAt ?? session.startedAt) - session.startedAt) / 60_000))
  const stats: [string, string][] = [[t.summary.duration, String(minutes)], [t.summary.sets, String(work.length)], [t.summary.volume, t.whole(sessionVolume(work, getExercise))]]

  return (
    <main className="flex min-h-dvh flex-col">
      <SubHeader title={t.date(toISO(session.startedAt))} onBack={() => back('vandaag')} />
      <div className="flex-1 px-5">
        <div className="relative">
          <h1 className="display pt-4 text-[clamp(56px,17.5vw,76px)]">{t.summary.title}</h1>
          <p className="title mt-2 text-[22px] text-muted">{t.dayName(dayOfSession(session))}</p>
          <BodyMap primary={primary} secondary={secondary} view={primary.includes('rug') && !primary.includes('borst') ? 'achter' : 'voor'} className="absolute top-2 -right-1 h-[270px]" />
        </div>
        <dl className="mt-9 flex flex-col gap-5">
          {stats.map(([label, value]) => <div key={label}><dd className="display text-[54px]">{value}</dd><dt className="label mt-1">{label}</dt></div>)}
        </dl>

        <section className="mt-10">
          {records.length > 0 ? <>
            <h2 className="title text-[24px]">{t.summary.records}</h2>
            <ul className="mt-3 flex flex-col gap-4">
              {records.map((r) => (
                <li key={r.e.id} className="flex items-end justify-between gap-4">
                  <span className="min-w-0"><span className="block font-[680]">{r.e.name}</span><span className="label">{t.workout.recordKind(r.kind, r.e)}, {t.summary.previousBest(r.was)}</span></span>
                  <span className="display shrink-0 text-[28px] text-accent">{r.value}</span>
                </li>
              ))}
            </ul>
          </> : !isFirst && <p className="text-muted">{t.summary.noRecords}</p>}
        </section>

        {latest && <section className="mt-10">
          {up.length > 0 ? <>
            <h2 className="title text-[24px]">{t.summary.up}</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {up.map(({ e, a }) => (
                <li key={e.id} className="flex items-baseline justify-between gap-4"><span className="font-[620]">{e.name}</span>
                  <span className="title shrink-0 text-[19px]">{a.weight && a.reason.code === 'omhoog' ? t.weight(e, a.weight) : `${a.reps[0]} ${e.metric === 'seconden' ? 's' : 'x'}`}</span></li>
              ))}
            </ul>
          </> : <p className="text-muted">{isFirst ? t.summary.firstDone : t.summary.noUp}</p>}
        </section>}

        <section className="mt-10 pb-6"><h2 className="title mb-4 text-[24px]">{t.summary.all}</h2><SetsByEntry session={session} sets={mine} /></section>
      </div>
      {latest && <footer className="sticky bottom-0 bg-gradient-to-t from-bg from-75% to-transparent px-5 pt-6 pb-[calc(16px+var(--safe-bottom))]"><Button variant="primary" size="lg" onClick={() => go('vandaag', true)}>{t.summary.close}</Button></footer>}
    </main>
  )
}
