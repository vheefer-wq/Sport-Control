import { useState, type PointerEvent } from 'react'
import { num } from '../i18n/nl.ts'

export interface Series { label: string; values: (number | null)[]; dashed?: boolean }

const W = 350
const H = 210
const PAD = { left: 34, right: 12, top: 14, bottom: 26 }

function niceTicks(min: number, max: number): number[] {
  const raw = (max - min) / 3 || 1
  const base = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * base).find((s) => s >= raw) ?? raw
  const start = Math.floor(min / step) * step
  const ticks: number[] = []
  for (let v = start; v < max + step; v += step) ticks.push(Math.round(v * 100) / 100)
  return ticks
}

/** Lijnen op één as. Tik of sleep voor de losse waarden; het accent markeert alleen het record. */
export function LineChart({ series, dates, unit, dateLabel, label, hint }: { series: Series[]; dates: number[]; unit: string; dateLabel: (d: number) => string; label: string; hint: string }) {
  const [picked, setPicked] = useState<number | null>(null)
  const all = series.flatMap((s) => s.values).filter((v) => v !== null)
  const ticks = niceTicks(Math.min(...all), Math.max(...all))
  const lo = ticks[0]!
  const hi = ticks.at(-1)!
  const first = dates[0]!
  const span = dates.at(-1)! - first || 1
  const x = (i: number) => PAD.left + ((dates[i]! - first) / span) * (W - PAD.left - PAD.right)
  const y = (v: number) => H - PAD.bottom - ((v - lo) / (hi - lo || 1)) * (H - PAD.top - PAD.bottom)
  const main = series[0]!
  const best = main.values.reduce<number>((b, v, i) => ((v ?? -1) > (main.values[b] ?? -1) ? i : b), 0)
  const index = picked ?? dates.length - 1

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    setPicked(dates.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0))
  }
  return (
    <figure>
      <figcaption className="mb-2 flex min-h-[62px] flex-wrap items-end gap-x-6 gap-y-1" aria-live="polite">
        {series.map((s) => (
          <span key={s.label}>
            <span className="label flex items-center gap-2"><svg width="18" height="4" aria-hidden="true"><path d="M0 2h18" stroke={s.dashed ? 'var(--color-muted)' : 'var(--color-ink)'} strokeWidth="3" strokeDasharray={s.dashed ? '4 3' : undefined} /></svg>{s.label}</span>
            <span className="title text-[24px]">{s.values[index] == null ? '–' : `${num(Math.round(s.values[index] * 10) / 10)}${unit}`}</span>
          </span>
        ))}
        <span className="label ml-auto pb-1">{dateLabel(dates[index]!)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={label} onPointerDown={pick} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'mouse') pick(e) }}>
        {ticks.map((v) => <g key={v}><path d={`M${PAD.left} ${y(v)}H${W - PAD.right}`} stroke="var(--color-raised)" /><text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">{num(v)}</text></g>)}
        <path d={`M${x(index)} ${PAD.top}V${H - PAD.bottom}`} stroke="var(--color-body)" />
        {[...series].reverse().map((s) => {
          const points = s.values.map((v, i) => (v === null ? null : [x(i), y(v)] as const)).filter((p) => p !== null)
          return <path key={s.label} d={points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('')} fill="none" stroke={s.dashed ? 'var(--color-muted)' : 'var(--color-ink)'} strokeWidth={s.dashed ? 2 : 3} strokeDasharray={s.dashed ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
        })}
        {main.values[best] !== null && <circle cx={x(best)} cy={y(main.values[best]!)} r="5.500" fill="var(--color-accent)" stroke="var(--color-bg)" strokeWidth="2" />}
        {main.values[index] != null && <circle cx={x(index)} cy={y(main.values[index])} r="5" fill={index === best ? 'var(--color-accent)' : 'var(--color-ink)'} stroke="var(--color-bg)" strokeWidth="2" />}
        <text x={PAD.left} y={H - 6} fontSize="12" fill="var(--color-muted)">{dateLabel(first)}</text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" fontSize="12" fill="var(--color-muted)">{dateLabel(dates.at(-1)!)}</text>
      </svg>
      <p className="label mt-1">{hint}</p>
    </figure>
  )
}

/** Trainingen per week, met de planning als lijn. */
export function WeekBars({ data, planned, plannedLabel, describe, startLabel, endLabel }: { data: { week: string; count: number }[]; planned: number; plannedLabel: string; describe: (week: string, n: number) => string; startLabel: string; endLabel: string }) {
  const [picked, setPicked] = useState<number | null>(null)
  const max = Math.max(planned, ...data.map((d) => d.count), 1)
  const index = picked ?? data.length - 1
  return (
    <figure>
      <figcaption className="label mb-3 flex justify-between"><span aria-live="polite" className="text-ink">{describe(data[index]!.week, data[index]!.count)}</span><span>{plannedLabel}</span></figcaption>
      <div className="relative h-[120px]">
        <div className="absolute inset-x-0 border-t border-dashed border-muted" style={{ bottom: `${(planned / max) * 100}%` }} aria-hidden="true" />
        <div className="flex h-full items-end gap-[2px]">
          {data.map((d, i) => (
            <button key={d.week} type="button" aria-label={describe(d.week, d.count)} onClick={() => setPicked(i)} className="flex h-full min-w-0 flex-1 items-end justify-center">
              <span className={`block w-full max-w-9 rounded-t-[4px] transition-colors ${i === index ? 'bg-ink' : 'bg-muted'}`} style={{ height: d.count ? `${(d.count / max) * 100}%` : '3px' }} />
            </button>
          ))}
        </div>
      </div>
      <div className="label mt-2 flex justify-between"><span>{startLabel}</span><span>{endLabel}</span></div>
    </figure>
  )
}

/** Kleine lijn zonder assen, alleen als richting naast een getal. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  const points = values.map((v, i) => `${(2 + (i / (values.length - 1)) * 60).toFixed(1)} ${(range ? 26 - ((v - min) / range) * 22 : 15).toFixed(1)}`)
  return <svg width="64" height="30" aria-hidden="true"><path d={`M${points.join('L')}`} fill="none" stroke="var(--color-muted)" strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round" /></svg>
}
