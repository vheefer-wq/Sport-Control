import { useState } from 'react'
import { actions, useAppData } from '../data/hooks.ts'
import { getExercise } from '../data/exercises.ts'
import { repStep, MAX_REPS } from '../engine/progression.ts'
import type { Exercise, SetLog } from '../engine/types.ts'
import { loadFor, nextDown, nextUp, withStep } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { Button, Sheet } from '../ui/controls.tsx'
import { NumberDial } from './NumberDial.tsx'
import { StepChoice } from './StepChoice.tsx'

/** Een gedane set corrigeren of verwijderen, tijdens of na de training. */
export function SetEditor({ set, index, onClose }: { set: SetLog; index: number; onClose: () => void }) {
  const { profile, prefs } = useAppData()
  const e = getExercise(set.exerciseId)
  const step = withStep(profile.loadSteps[loadFor(e, profile.equipment)], prefs.find((p) => p.exerciseId === e.id)?.entryStep)
  const [weight, setWeight] = useState(set.weight)
  const [reps, setReps] = useState(set.reps)
  const inc = repStep(e)
  return (
    <Sheet title={set.kind === 'opwarm' ? t.workout.editWarmup : t.workout.editSet(index)} onClose={onClose}>
      <p className="mb-4 text-muted">{e.name}</p>
      <NumberDial label={e.weightMode === 'band' ? t.workout.band : e.weightMode === 'lichaam' ? t.workout.extra : t.workout.weight} unit={t.workout.weightUnit(e)} value={weight} decimals={e.weightMode !== 'band'}
        min={e.weightMode === 'band' ? 1 : 0} max={e.weightMode === 'band' ? 5 : 999} onChange={setWeight} up={nextUp(weight, step)} down={nextDown(weight, step)} />
      <NumberDial label={e.metric === 'seconden' ? t.workout.seconds : t.workout.reps} unit={t.workout.repsUnit(e)} value={reps} decimals={false} min={0} max={MAX_REPS} onChange={setReps} up={reps + inc} down={reps > 0 ? Math.max(0, reps - inc) : null} />
      <StepChoice exerciseId={e.id} />
      <div className="mt-5 flex flex-col gap-2">
        <Button className="min-h-14 !bg-ink !text-bg" onClick={() => { void actions.updateSet({ ...set, weight, reps }); onClose() }}>{t.save}</Button>
        <Button variant="quiet" icon="trash" onClick={() => { void actions.removeSet(set); onClose() }}>{t.workout.deleteSet}</Button>
      </div>
    </Sheet>
  )
}

/** Gedane sets als knoppen; tik om te verbeteren. */
export function SetChips({ exercise, sets }: { exercise: Exercise; sets: SetLog[] }) {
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
