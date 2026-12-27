import { useState, type ReactNode } from 'react'
import { useAppData } from '../data/hooks.ts'
import { EXERCISES, getExercise } from '../data/exercises.ts'
import { alternatives } from '../engine/generator.ts'
import { muscleRuns } from '../engine/session.ts'
import type { Exercise, Muscle } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { IconButton } from '../ui/controls.tsx'
import { ExerciseMedia } from '../ui/ExerciseMedia.tsx'
import { Icon } from '../ui/icons.tsx'

/** Rij met beeld tot aan de linkerrand. */
export function ExerciseRow({ exercise, meta, onClick, trailing, label, compact, tight }: { exercise: Exercise; meta: ReactNode; onClick?: () => void; trailing?: ReactNode; label?: string; compact?: boolean; /** Smaller beeld, als er rechts een knop staat. */ tight?: boolean }) {
  const body = (
    <>
      {compact ? <span className="min-h-[72px] w-1 shrink-0" /> : <ExerciseMedia exercise={exercise} variant="thumb" className={`h-[84px] shrink-0 ${tight ? 'w-[76px]' : 'w-[112px]'}`} />}
      <span className="min-w-0 flex-1 py-2"><span className={`title block [overflow-wrap:anywhere] hyphens-auto ${tight ? 'text-[16px]' : 'text-[18px]'}`}>{exercise.name}</span><span className="label mt-1 block">{meta}</span></span>
    </>
  )
  return (
    <li className="flex items-center pr-3">
      {onClick
        ? <button type="button" onClick={onClick} aria-label={label} className="press flex min-w-0 flex-1 items-center gap-4 text-left">{body}</button>
        : <div className="flex min-w-0 flex-1 items-center gap-4">{body}</div>}
      {trailing}
    </li>
  )
}

/** Oefeningen onder een kop per spiergroep, met wat je er in totaal voor doet. */
export function MuscleGroups<T extends { muscle: Muscle }>({ items, setsOf, render, className = 'px-5', listClass = 'flex flex-col gap-1' }: { items: T[]; setsOf?: (item: T) => number; render: (item: T) => ReactNode; className?: string; listClass?: string }) {
  return (
    <div className="flex flex-col gap-6">
      {muscleRuns(items).map((run, i) => (
        <section key={`${run.muscle}-${i}`} aria-label={t.muscle(run.muscle)}>
          <h3 className={`mb-2 ${className}`}><span className="title text-[22px]">{t.muscle(run.muscle)}</span>{setsOf && <span className="label ml-3">{t.exercises(run.items.length)}, {t.sets(run.items.reduce((n, x) => n + setsOf(x), 0))}</span>}</h3>
          <ul className={listClass}>{run.items.map(render)}</ul>
        </section>
      ))}
    </div>
  )
}

/** Zonder foto staan de techniekpunten al in het beeld; dan blijft alleen het veiligheidspunt over. */
export function TechniqueList({ exercise, cues = true }: { exercise: Exercise; cues?: boolean }) {
  return (
    <>
      {cues && <ol className="flex flex-col gap-2">
        {exercise.cues.map((cue, i) => <li key={cue} className="flex gap-3"><span className="title w-4 text-muted">{i + 1}</span>{cue}</li>)}
      </ol>}
      {exercise.safety && (
        <p className="mt-4 flex gap-3 rounded-[var(--radius-control)] bg-raised p-4 text-[15px]"><Icon name="shield" className="mt-0.5 shrink-0" size={22} /><span><strong className="font-[720]">{t.workout.safety}.</strong> {exercise.safety}</span></p>
      )}
    </>
  )
}

export type ReplaceChoice = 'vandaag' | 'altijd' | 'nooit'

/** Drie alternatieven, dan één keuze voor hoe lang. */
export function ReplacePanel({ exerciseId, inWorkout, onReplace }: { exerciseId: string; inWorkout: string[]; onReplace: (id: string, scope: ReplaceChoice) => void }) {
  const { profile, prefs } = useAppData()
  const [picked, setPicked] = useState<string | null>(null)
  const options = alternatives(exerciseId, inWorkout, EXERCISES, profile.equipment, prefs, profile.experience)
  const old = getExercise(exerciseId)

  if (picked) {
    const chosen = getExercise(picked)
    const scopes: [ReplaceChoice, string, string][] = [['vandaag', t.replace.today, t.replace.todayHint], ['altijd', t.replace.always, t.replace.alwaysHint], ['nooit', t.replace.never(old.name), t.replace.neverHint]]
    return (
      <div>
        <div className="mb-4 flex items-center gap-1"><IconButton icon="back" label={t.back} onClick={() => setPicked(null)} className="-ml-3" /><span className="title text-[20px]">{chosen.name}</span></div>
        <div className="flex flex-col gap-2">
          {scopes.map(([scope, title, hint]) => (
            <button key={scope} type="button" onClick={() => onReplace(picked, scope)} className="press min-h-[68px] rounded-[var(--radius-control)] bg-raised px-5 py-3 text-left">
              <span className="title block text-[17px]">{title}</span><span className="label">{hint}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div>
      <p className="mb-3 text-muted">{options.length === 0 ? t.replace.none : options.length < 3 ? t.replace.fewer : t.replace.pick}</p>
      <ul className="-mx-5 flex flex-col gap-1">
        {options.map((e) => <ExerciseRow key={e.id} exercise={e} meta={e.requires.length === 0 ? t.exercise.none : e.requires.map((g) => t.equipment(g.find((x) => profile.equipment.includes(x)) ?? g[0]!)).join(', ')} onClick={() => setPicked(e.id)} trailing={<Icon name="forward" className="text-muted" />} />)}
      </ul>
    </div>
  )
}

