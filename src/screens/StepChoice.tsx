import { actions, useAppData } from '../data/hooks.ts'
import { getExercise } from '../data/exercises.ts'
import { FINE_STEP, loadFor } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { Segmented } from '../ui/controls.tsx'

/** Hoeveel kg één tik is, per oefening onthouden. Het advies blijft rekenen met de stap uit Profiel. */
export function StepChoice({ exerciseId }: { exerciseId: string }) {
  const { profile, prefs } = useAppData()
  const e = getExercise(exerciseId)
  if (e.weightMode === 'band') return null
  const usual = profile.loadSteps[loadFor(e, profile.equipment)].step
  const chosen = prefs.find((p) => p.exerciseId === exerciseId)?.entryStep ?? usual
  const options = [...new Set([FINE_STEP, 1, usual, chosen])].sort((a, b) => a - b)
  return (
    <div className="mt-2 flex items-center justify-between gap-4">
      <span>{t.log.step}</span>
      <div className="w-[210px] shrink-0"><Segmented label={t.log.step} value={chosen} options={options.map((value) => ({ value, label: t.log.stepOption(value) }))} onChange={(v) => void actions.updatePrefs(exerciseId, { entryStep: v === usual ? undefined : v })} /></div>
    </div>
  )
}
