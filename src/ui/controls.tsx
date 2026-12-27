import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { t } from '../i18n/nl.ts'
import { Icon, type IconName } from './icons.tsx'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet'; size?: 'lg' | 'md'; icon?: IconName }

export function Button({ variant = 'secondary', size = 'md', icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        'press flex items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 text-center',
        size === 'lg' ? 'min-h-[68px] w-full text-[21px] title' : 'min-h-12 py-2 text-[16px] font-[650]',
        variant === 'primary' ? 'bg-accent text-bg disabled:bg-raised disabled:text-muted' : 'disabled:opacity-40',
        variant === 'secondary' && 'bg-raised text-ink',
        variant === 'quiet' && 'text-ink',
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 26 : 21} />}
      {children}
    </button>
  )
}

export function IconButton({ icon, label, className, size = 24, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; size?: number }) {
  return (
    <button type="button" aria-label={label} className={cx('press grid size-12 shrink-0 place-items-center rounded-full disabled:opacity-25', className)} {...rest}>
      <Icon name={icon} size={size} />
    </button>
  )
}

/** Eén tik is één stap; vasthouden loopt door. */
export function RepeatButton({ onStep, disabled, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & { onStep: () => void }) {
  const step = useRef(onStep)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const repeated = useRef(false)
  useEffect(() => { step.current = onStep })
  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])
  const loop = () => { repeated.current = true; step.current(); timer.current = setTimeout(loop, 110) }
  return (
    <button
      type="button" disabled={disabled}
      onPointerDown={() => { repeated.current = false; stop(); timer.current = setTimeout(loop, 450) }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!repeated.current) step.current(); repeated.current = false }}
      {...rest}
    />
  )
}

export function Stepper({ value, onChange, min, max, step = 1, label, format = String, disabled, typed }: {
  value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string; format?: (v: number) => string; disabled?: boolean
  /** Tik op het getal om het in te typen. */
  typed?: boolean
}) {
  const [typing, setTyping] = useState(false)
  const button = 'press grid size-12 place-items-center rounded-full bg-raised disabled:opacity-25'
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <RepeatButton className={button} aria-label={t.workout.lower(label)} disabled={disabled || value <= min} onStep={() => onChange(Math.max(min, value - step))}><Icon name="minus" size={20} /></RepeatButton>
      {typed
        ? <button type="button" onClick={() => setTyping(true)} aria-label={t.workout.edit(label, format(value))} className="press title min-h-12 min-w-[74px] rounded-[var(--radius-control)] text-center text-[20px] underline decoration-muted decoration-2 underline-offset-[6px]">{format(value)}</button>
        : <span className="title min-w-[74px] text-center text-[20px]" aria-live="polite">{format(value)}</span>}
      <RepeatButton className={button} aria-label={t.workout.raise(label)} disabled={disabled || value >= max} onStep={() => onChange(Math.min(max, value + step))}><Icon name="plus" size={20} /></RepeatButton>
      {typing && <Numpad title={label} unit="" initial={value} decimals={false} min={min} max={max} onClose={() => setTyping(false)} onSubmit={(v) => { onChange(v); setTyping(false) }} />}
    </div>
  )
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex min-h-14 w-full items-center justify-between gap-4 text-left disabled:opacity-45">
      <span><span className="block">{label}</span>{hint && <span className="label block">{hint}</span>}</span>
      <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors duration-150', checked ? 'bg-ink' : 'bg-body')}>
        <span className={cx('absolute top-1 grid size-6 place-items-center rounded-full transition-[left] duration-150', checked ? 'left-7 bg-bg text-ink' : 'left-1 bg-ink')}>{checked && <Icon name="check" size={14} />}</span>
      </span>
    </button>
  )
}

export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-[var(--radius-control)] bg-surface p-1">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={cx('press min-h-12 flex-auto whitespace-nowrap rounded-[11px] px-1 text-[14px] font-[650]', o.value === value ? 'bg-ink text-bg' : 'text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ onClose, title, children }: { onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="px-5 pt-3 pb-[calc(20px+var(--safe-bottom))]">
        <div className="mb-2 flex items-center justify-between gap-4">
          <h2 className="title text-[22px]">{title}</h2>
          <IconButton icon="close" label={t.close} onClick={onClose} className="-mr-3" />
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, text, action, onConfirm, onClose }: { title: string; text: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="mb-6 text-muted">{text}</p>
      <div className="flex flex-col gap-2">
        <Button onClick={onConfirm} className="min-h-14 !bg-ink !text-bg">{action}</Button>
        <Button variant="quiet" onClick={onClose}>{t.cancel}</Button>
      </div>
    </Sheet>
  )
}

/** Directe invoer met grote toetsen, zonder systeemtoetsenbord. */
export function Numpad({ title, unit, initial, decimals, min, max, onSubmit, onClose }: {
  title: string; unit: string; initial: number | null; decimals: boolean; min: number; max: number; onSubmit: (v: number) => void; onClose: () => void
}) {
  const [text, setText] = useState('')
  const [fresh, setFresh] = useState(true)
  const shown = fresh ? (initial === null ? '0' : plain(initial)) : text || '0'
  const value = fresh ? initial : Number((text || '0').replace(',', '.'))
  const valid = value !== null && value >= min && value <= max
  const type = (key: string) => {
    setText((old) => {
      const base = fresh ? '' : old
      if (key === ',') return base.includes(',') ? base : `${base || '0'},`
      if (/,\d\d$/.test(base) || base.replace(',', '').length >= 5) return base
      return base === '0' ? key : base + key
    })
    setFresh(false)
  }
  const erase = () => { setText((old) => (fresh ? '' : old.slice(0, -1))); setFresh(false) }
  const key = 'press title grid min-h-[60px] place-items-center rounded-[var(--radius-control)] bg-raised text-[26px]'
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="mb-4 text-center">
        <output className={cx('display block text-[72px]', fresh && 'text-muted')} aria-live="polite">{shown}</output>
        <span className="label" role={valid || fresh ? undefined : 'alert'}>{valid || fresh ? unit : t.workout.outOfRange(plain(min), plain(max))}</span>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <button key={k} type="button" className={key} onClick={() => type(k)}>{k}</button>)}
        {decimals ? <button type="button" className={key} aria-label={t.comma} onClick={() => type(',')}>,</button> : <span />}
        <button type="button" className={key} onClick={() => type('0')}>0</button>
        <button type="button" className={key} aria-label={t.remove} onClick={erase}><Icon name="backspace" /></button>
      </div>
      <Button size="lg" variant="primary" disabled={!valid} onClick={() => value !== null && onSubmit(value)}>{t.save}</Button>
    </Sheet>
  )
}
const plain = (n: number) => String(n).replace('.', ',')

/** Vaste kop met terugknop voor vervolgschermen. */
export function SubHeader({ title, onBack, action }: { title?: string; onBack: () => void; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 bg-bg pt-safe">
      <div className="flex min-h-14 items-center gap-1 px-2">
        <IconButton icon="back" label={t.back} onClick={onBack} />
        <span className="min-w-0 flex-1 text-[17px] leading-tight font-[720]">{title}</span>
        {action}
      </div>
    </header>
  )
}

type ToastAction = { label: string; onClick: () => void }
export function Toast({ message, action, second, onDone }: { message: string; action?: ToastAction; second?: ToastAction; onDone: () => void }) {
  const time = action ? 6000 : 3200
  useEffect(() => { const id = setTimeout(onDone, time); return () => clearTimeout(id) }, [message, time, onDone])
  const button = (a: ToastAction) => <button type="button" onClick={a.onClick} className={`press min-h-14 shrink-0 font-[720] underline underline-offset-4 ${second ? 'px-2.5 last:pr-5' : 'px-5'}`}>{a.label}</button>
  return <div className="fixed inset-x-5 bottom-[calc(96px+var(--safe-bottom))] z-40 mx-auto max-w-[520px] flex items-center rounded-[var(--radius-control)] bg-ink font-[620] text-bg"><span role="status" className="min-w-0 flex-1 px-5 py-4">{message}</span>{second && button(second)}{action && button(action)}</div>
}
