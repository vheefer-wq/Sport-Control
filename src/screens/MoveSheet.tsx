import { useState } from 'react'
import { actions, useAppData } from '../data/hooks.ts'
import { addDays, daysBetween, weekdayOf } from '../engine/dates.ts'
import { buildSchedule, hasFixedDays } from '../engine/schedule.ts'
import type { ISODate, Weekday } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { Button, Segmented, Sheet } from '../ui/controls.tsx'
import { useToday } from '../ui/device.ts'

const WEEK: Weekday[] = [0, 1, 2, 3, 4, 5, 6]

/** Een training verschuiven: deze keer of elke week. Een bezette dag is geen probleem; dan schuift de rest door. */
export function MoveSheet({ date, dayId, onClose, onMoved }: { date: ISODate; dayId: string; onClose: () => void; onMoved?: (to: ISODate | null) => void }) {
  const { profile, program, sessions, active } = useAppData()
  const today = useToday()
  const [weekly, setWeekly] = useState(false)
  const fixed = hasFixedDays(program.days)
  const day = program.days.find((d) => d.id === dayId)
  if (!day) return null
  const nameOf = (id: string | null | undefined) => { const d = program.days.find((x) => x.id === id); return d ? t.dayName(d) : null }
  const start = date < addDays(today, 7) ? today : addDays(date, -6)
  const options = buildSchedule(program, profile.trainingDays, sessions, start, date < addDays(today, 7) ? 9 : 13, today)
    .filter((d) => d.date !== date && d.status !== 'gedaan' && (fixed || d.status === 'rust'))
  const finish = async (work: Promise<void>, to: ISODate | null) => { await work; onClose(); onMoved?.(to) }
  const label = (d: ISODate) => (d === today ? t.schema.today : daysBetween(today, d) === 1 ? t.today.tomorrow : t.weekday(weekdayOf(d)))
  return (
    <Sheet title={t.move.title(t.dayName(day))} onClose={onClose}>
      {fixed && day.weekday !== undefined && date >= today && !active && (
        <div className="mb-4"><Segmented label={t.move.how} value={weekly ? 'week' : 'keer'} onChange={(v) => setWeekly(v === 'week')} options={[{ value: 'keer', label: t.move.once }, { value: 'week', label: t.move.weekly }]} /></div>
      )}
      <div className="flex flex-col gap-2">
        {weekly
          ? WEEK.filter((d) => d !== day.weekday).map((d) => {
            const there = program.days.find((x) => x.weekday === d)
            return <Button key={d} className="!justify-between min-h-14" onClick={() => void finish(actions.moveWeekday(day.weekday!, d), null)}><span>{t.weekday(d)}</span><span className="text-right text-[14px] text-muted">{there ? t.move.swaps(t.dayName(there)) : t.move.free}</span></Button>
          })
          : options.map((d) => (
            <Button key={d.date} className="!justify-between min-h-14" onClick={() => void finish(actions.moveDay(date, d.date), d.date)}>
              <span className="shrink-0 text-left">{label(d.date)} <span className="label">{t.dateShort(d.date)}</span></span><span className="text-right text-[14px] text-muted">{d.dayId ? t.move.pushes(nameOf(d.dayId) ?? '') : t.move.free}</span>
            </Button>
          ))}
      </div>
      {!weekly && <Button variant="quiet" className="mt-2 w-full" onClick={() => void finish(actions.skipDay(date), null)}>{fixed ? t.move.skip : t.move.rest}</Button>}
    </Sheet>
  )
}
