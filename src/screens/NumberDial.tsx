import { useState } from 'react'
import { num, t } from '../i18n/nl.ts'
import { Numpad, RepeatButton } from '../ui/controls.tsx'
import { Icon } from '../ui/icons.tsx'

interface Props {
  label: string; unit: string; value: number | null; decimals: boolean; min: number; max: number
  /** Volgende stap omhoog of omlaag; null als dat niet bestaat. */
  up: number | null; down: number | null
  onChange: (v: number) => void
  placeholder?: string; live?: number | null
}

/** Zeer groot getal met knoppen aan weerszijden. Tik op het getal voor directe invoer. */
export function NumberDial({ label, unit, value, decimals, min, max, up, down, onChange, placeholder, live }: Props) {
  const [typing, setTyping] = useState(false)
  const shown = live ?? value
  const text = shown === null ? (placeholder ?? '0') : num(shown)
  const round = 'press grid size-[64px] shrink-0 place-items-center rounded-full bg-raised disabled:opacity-25'
  return (
    <div className="flex items-center justify-between" role="group" aria-label={label}>
      <RepeatButton className={round} aria-label={t.workout.lower(label)} disabled={down === null} onStep={() => down !== null && onChange(down)}><Icon name="minus" size={28} /></RepeatButton>
      <button type="button" onClick={() => setTyping(true)} aria-label={t.workout.edit(label, `${text} ${unit}`)} className="press min-w-0 flex-1 px-1 py-1 text-center">
        <span className={`display block text-[clamp(64px,18.500vw,76px)] whitespace-nowrap ${value === null ? 'text-muted' : ''} ${text.length > 5 ? '!text-[64px] ![font-stretch:88%]' : text.length > 4 ? '![font-stretch:100%]' : ''}`}>{text}</span>
        <span className="label mt-1 block">{unit}</span>
      </button>
      <RepeatButton className={round} aria-label={t.workout.raise(label)} disabled={up === null} onStep={() => up !== null && onChange(up)}><Icon name="plus" size={28} /></RepeatButton>
      {typing && <Numpad title={label} unit={unit} initial={value} decimals={decimals} min={min} max={max} onClose={() => setTyping(false)} onSubmit={(v) => { onChange(v); setTyping(false) }} />}
    </div>
  )
}
