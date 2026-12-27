import { useState } from 'react'
import { addDays, fromISO } from '../engine/dates.ts'
import { t } from '../i18n/nl.ts'
import { useToday } from '../ui/device.ts'

type Period = keyof typeof t.progress.periods
const DAYS: Record<Period, number | null> = { '4w': 28, '3m': 91, '1j': 365, alles: null }
export const PERIODS = (Object.keys(DAYS) as Period[]).map((value) => ({ value, label: t.progress.periods[value] }))
/** Onthoudt de keuze bij wisselen tussen overzicht en oefening. */
let remembered: Period = '3m'

export function usePeriod() {
  const [period, set] = useState<Period>(remembered)
  const today = useToday()
  const length = DAYS[period]
  const from = length === null ? 0 : fromISO(addDays(today, -length)).getTime()
  return { period, from, setPeriod: (p: Period) => { remembered = p; set(p) } }
}
