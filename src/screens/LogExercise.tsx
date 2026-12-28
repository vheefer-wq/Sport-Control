import { useRef, useState } from 'react'
import { actions, useAdvices, useAppData, useSets } from '../data/hooks.ts'
import { getExercise } from '../data/exercises.ts'
import { configFor, MAX_REPS, repStep } from '../engine/progression.ts'
import type { Advice, SetLog } from '../engine/types.ts'
import { loadFor, nextDown, nextUp, withStep } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { Button, Numpad, Stepper } from '../ui/controls.tsx'
import { vibrate } from '../ui/device.ts'
import { go } from '../ui/router.ts'
import { NumberDial } from './NumberDial.tsx'
import { SetChips } from './SetEditor.tsx'
import { StepChoice } from './StepChoice.tsx'

/** Na het doen van een oefening: gewicht en herhalingen invullen en op Gedaan tikken. */
export function LogExercise({ exerciseId, dayId, uid, onDone }: { exerciseId: string; dayId: string; uid: string; onDone: () => void }) {
  const { active } = useAppData()
  const entry = active?.entries.find((e) => e.uid === uid || e.plannedUid === uid)
  const sets = useSets({ sessionId: active?.id ?? 'geen' })
  const advice = useAdvices([exerciseId])?.[exerciseId]
  if (!sets || !advice) return null
  const mine = sets.filter((s) => s.entryUid === entry?.uid && s.kind === 'werk')
  if (entry?.status === 'klaar') {
    return (
      <section className="mb-6">
        <h3 className="title mb-1 text-[20px]">{t.log.doneTitle}</h3>
        <p className="label mb-3">{t.log.edit}</p>
        <SetChips exercise={getExercise(exerciseId)} sets={mine} />
      </section>
    )
  }
  return <Form exerciseId={exerciseId} dayId={dayId} uid={uid} earlier={mine} advice={advice} onDone={onDone} />
}

function Form({ exerciseId, dayId, uid, earlier, advice, onDone }: { exerciseId: string; dayId: string; uid: string; earlier: SetLog[]; advice: Advice; onDone: () => void }) {
  const { profile, prefs } = useAppData()
  const e = getExercise(exerciseId)
  const pref = prefs.find((p) => p.exerciseId === exerciseId)
  const step = withStep(profile.loadSteps[loadFor(e, profile.equipment)], pref?.entryStep)
  const inc = repStep(e)
  const config = configFor(e, profile, pref)
  const [count, setCount] = useState(Math.max(1, config.sets - earlier.length))
  /** Alleen wat zelf is ingevuld; een set zonder eigen waarde neemt de vorige over. */
  const [own, setOwn] = useState<{ weight?: number; reps?: number }[]>([])
  const [picked, setPicked] = useState(0)
  const [asking, setAsking] = useState(false)
  const busy = useRef(false)
  const band = e.weightMode === 'band'
  const [min, max] = band ? [1, 5] : [0, 999]
  const choose = band ? t.workout.chooseBand : t.workout.chooseWeight

  const before = (i: number, key: 'weight' | 'reps') => own.slice(0, i + 1).findLast((o) => o?.[key] !== undefined)?.[key]
  const rows = Array.from({ length: count }, (_, i) => ({
    weight: before(i, 'weight') ?? earlier.at(-1)?.weight ?? advice.weight,
    reps: before(i, 'reps') ?? advice.reps[earlier.length + i] ?? advice.reps.at(-1) ?? config.repMin,
  }))
  const at = Math.min(picked, count - 1)
  const { weight, reps } = rows[at]!
  const change = (patch: { weight?: number; reps?: number }) => setOwn(Array.from({ length: Math.max(own.length, at + 1) }, (_, i) => (i === at ? { ...own[i], ...patch } : own[i] ?? {})))
  const missing = rows.findIndex((r) => r.weight === null)

  const save = async () => {
    if (busy.current) return
    busy.current = true
    try {
      if (profile.vibration) vibrate(18)
      const result = await actions.completeExercise(dayId, uid, rows.map((r) => ({ weight: r.weight!, reps: r.reps })))
      onDone()
      if (result && result.session.entries.every((x) => x.status !== 'open')) go('training')
    } finally { busy.current = false }
  }
  return (
    <section className="mb-7" aria-label={t.log.title}>
      <h3 className="title mb-3 text-[20px]">{t.log.title}</h3>
      <div role="radiogroup" aria-label={t.log.choose} className="mb-3 grid grid-cols-3 gap-2">
        {rows.map((r, i) => (
          <button key={i} type="button" role="radio" aria-checked={i === at} onClick={() => setPicked(i)} className={`press min-h-[60px] rounded-[var(--radius-control)] px-1 py-2 text-center ${i === at ? 'bg-ink text-bg' : 'bg-raised'}`}>
            <span className={`block text-[13px] font-[650] ${i === at ? '' : 'text-muted'}`}>{t.log.set(earlier.length + i + 1)}</span>
            <span className="block font-[720] whitespace-nowrap">{r.weight === null ? `? x ${r.reps}` : t.setShort(e, r.weight, r.reps)}</span>
          </button>
        ))}
      </div>
      <NumberDial label={band ? t.workout.band : e.weightMode === 'lichaam' ? t.workout.extra : t.workout.weight} unit={t.workout.weightUnit(e)} value={weight} placeholder="?" decimals={!band} min={min} max={max}
        up={weight === null ? step.min : nextUp(weight, step)} down={weight === null ? null : nextDown(weight, step)} onChange={(v) => change({ weight: v })} />
      <NumberDial label={e.metric === 'seconden' ? t.workout.seconds : t.workout.reps} unit={t.workout.repsUnit(e)} value={reps} decimals={false} min={1} max={MAX_REPS} up={reps + inc} down={reps > 1 ? Math.max(1, reps - inc) : null} onChange={(v) => change({ reps: v })} />
      <Button variant="primary" size="lg" icon={missing >= 0 ? undefined : 'check'} className="mt-4" onClick={() => { if (missing >= 0) { setPicked(missing); setAsking(true) } else void save() }}>{missing >= 0 ? choose : t.log.done}</Button>
      {count > 1 && <p className="label mt-3">{t.log.copied}</p>}
      <div className="mt-3 flex min-h-14 items-center justify-between"><span>{earlier.length ? t.log.setsLeft : t.exercise.sets}</span><Stepper label={t.exercise.sets} value={count} min={1} max={20} typed onChange={setCount} /></div>
      <StepChoice exerciseId={exerciseId} />
      {asking && <Numpad title={choose} unit={t.workout.weightUnit(e)} initial={null} decimals={!band} min={min} max={max} onClose={() => setAsking(false)} onSubmit={(v) => { change({ weight: v }); setAsking(false) }} />}
    </section>
  )
}
