import { useState } from 'react'
import { getExercise } from '../data/exercises.ts'
import { actions, useAppData } from '../data/hooks.ts'
import { configFor, MAX_REPS, repStep } from '../engine/progression.ts'
import type { ExerciseConfig } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { Button, Sheet, Stepper } from '../ui/controls.tsx'
import { ExerciseMedia } from '../ui/ExerciseMedia.tsx'
import { mediaFor } from '../data/media.ts'
import { go } from '../ui/router.ts'
import { LogExercise } from './LogExercise.tsx'
import { ReplacePanel, TechniqueList } from './exerciseParts.tsx'

interface Props { exerciseId: string; inWorkout: string[]; dayId?: string; plannedUid?: string; /** Waar het resultaat bij hoort; leeg als deze oefening nu niet aan de beurt is. */ log?: { dayId: string; uid: string }; onClose: () => void }

/** Alles over één oefening: beeld, techniek, instellingen en vervangen. */
export function ExerciseSheet({ exerciseId, inWorkout, dayId, plannedUid, log, onClose }: Props) {
  const { profile, prefs } = useAppData()
  const [replacing, setReplacing] = useState(false)
  const e = getExercise(exerciseId)
  const pref = prefs.find((p) => p.exerciseId === exerciseId)
  const config = configFor(e, profile, pref)
  const step = repStep(e)
  const set = (patch: Partial<ExerciseConfig>) => void actions.updatePrefs(exerciseId, patch)
  const custom = pref && (pref.sets ?? pref.repMin ?? pref.repMax ?? pref.restSec) !== undefined

  if (replacing && dayId && plannedUid) {
    return (
      <Sheet title={t.replace.title(e.name)} onClose={onClose}>
        <ReplacePanel exerciseId={exerciseId} inWorkout={inWorkout} onReplace={(id, scope) => {
          void (async () => {
            await actions.replaceInDay(dayId, plannedUid, id, scope === 'vandaag' ? 'vandaag' : 'altijd')
            if (scope === 'nooit') await actions.excludeExercise(exerciseId, id)
            onClose()
          })()
        }} />
      </Sheet>
    )
  }
  const time = e.metric === 'seconden'
  return (
    <Sheet title={e.name} onClose={onClose}>
      <ExerciseMedia exercise={e} variant="hero" className="-mx-5 mb-5 aspect-[4/3]" />
      {log && <LogExercise exerciseId={exerciseId} {...log} onDone={onClose} />}
      {mediaFor(e) && (
        <div className="mb-5 flex items-center gap-5">
          <BodyMap primary={[e.primary]} secondary={e.secondary} className="h-[132px]" />
          <dl className="text-[15px]">
            <dt className="label">{t.exercise.primary}</dt><dd className="font-[650]">{t.muscle(e.primary)}</dd>
            {t.helping(e) && <><dt className="label mt-2">{t.exercise.secondary}</dt><dd>{t.helping(e)}</dd></>}
          </dl>
        </div>
      )}
      <TechniqueList exercise={e} cues={mediaFor(e) !== null} />
      <h3 className="title mt-7 mb-1 text-[18px]">{t.exercise.settings}</h3>
      <ul>
        {([
          [t.exercise.sets, config.sets, 1, 20, 1, 'sets', String],
          [time ? t.exercise.secMin : t.exercise.repMin, config.repMin, step, MAX_REPS, step, 'repMin', String],
          [time ? t.exercise.secMax : t.exercise.repMax, config.repMax, step, MAX_REPS, step, 'repMax', String],
          [t.exercise.rest, config.restSec, 15, 300, 15, 'restSec', t.clock],
        ] as const).map(([label, value, min, max, inc, key, format]) => (
          <li key={key} className="flex min-h-14 items-center justify-between"><span>{label}</span><Stepper label={label} value={value} min={min} max={max} step={inc} format={format} typed={key !== 'restSec'} onChange={(v) => set(key === 'repMin' ? { repMin: v, repMax: Math.max(v, config.repMax) } : key === 'repMax' ? { repMax: v, repMin: Math.min(v, config.repMin) } : { [key]: v })} /></li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-2">
        {dayId && plannedUid && <Button icon="swap" onClick={() => setReplacing(true)}>{t.workout.replace}</Button>}
        <Button variant="quiet" onClick={() => { onClose(); go(`gewichten/${e.id}`) }}>{t.exercise.history}</Button>
        {custom && <Button variant="quiet" onClick={() => void actions.updatePrefs(exerciseId, { sets: undefined, repMin: undefined, repMax: undefined, restSec: undefined })}>{t.exercise.reset}</Button>}
      </div>
    </Sheet>
  )
}
