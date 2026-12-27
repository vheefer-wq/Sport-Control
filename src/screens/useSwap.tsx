import { useCallback, useState, type ReactNode } from 'react'
import { EXERCISES, getExercise } from '../data/exercises.ts'
import { actions, useAppData } from '../data/hooks.ts'
import { nextExercise } from '../engine/generator.ts'
import type { PlannedExercise, ProgramDay } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { IconButton, Toast } from '../ui/controls.tsx'

const shown = (p: PlannedExercise) => p.onceId ?? p.exerciseId

/** Knop naast een oefening die hem met één tik vervangt, en een melding om terug te gaan. */
export function useSwap(day: ProgramDay | undefined): { swapButton: (uid: string) => ReactNode; swapToast: ReactNode } {
  const { profile, prefs } = useAppData()
  const [last, setLast] = useState<{ dayId: string; old: PlannedExercise } | null>(null)
  const clear = useCallback(() => setLast(null), [])
  const swapButton = (uid: string) => {
    const planned = day?.exercises.find((p) => p.uid === uid)
    if (!day || !planned) return null
    const others = day.exercises.flatMap((p) => (p.uid === uid ? [] : [p.exerciseId, shown(p)]))
    if (!nextExercise(shown(planned), others, EXERCISES, profile.equipment, prefs, profile.experience)) return null
    return <IconButton icon="swap" label={t.replace.title(getExercise(shown(planned)).name)} onClick={() => void actions.swapInDay(day.id, uid).then((old) => old && setLast({ dayId: day.id, old }))} />
  }
  const now = last && last.dayId === day?.id ? day.exercises.find((p) => p.uid === last.old.uid) : undefined
  const swapToast = last && now && shown(now) !== shown(last.old) && (
    <Toast message={t.replace.swapped(getExercise(shown(last.old)).name, getExercise(shown(now)).name)} onDone={clear}
      action={{ label: t.replace.undo, onClick: () => { void actions.undoSwap(last.dayId, last.old); clear() } }} />
  )
  return { swapButton, swapToast }
}
