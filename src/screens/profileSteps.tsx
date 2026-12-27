import { useMemo, useState } from 'react'
import { PRESETS, type PresetId } from '../data/equipment.ts'
import { measureLongest, previewProgram, syncDayMuscles } from '../data/defaults.ts'
import { allMuscles, DURATIONS, suggestFit, type FitSuggestion } from '../engine/duration.ts'
import { EQUIPMENT, MUSCLES, type Equipment, type ExercisePrefs, type Experience, type Muscle, type Profile, type Weekday } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import { Button, Segmented, Stepper } from '../ui/controls.tsx'
import { GearIcon, Icon } from '../ui/icons.tsx'

export interface StepProps { profile: Profile; onChange: (patch: Partial<Profile>) => void }

function Choice({ selected, onClick, title, hint }: { selected: boolean; onClick: () => void; title: string; hint: string }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onClick}
      className={`press flex min-h-[84px] w-full items-center justify-between gap-4 rounded-[18px] px-5 py-3 text-left ${selected ? 'bg-ink text-bg' : 'bg-surface text-ink'}`}>
      <span><span className="title block text-[20px]">{title}</span><span className={`block text-[14px] ${selected ? 'text-body' : 'text-muted'}`}>{hint}</span></span>
      {selected && <Icon name="check" />}
    </button>
  )
}

export function DaysStep({ profile, onChange }: StepProps) {
  const [full, setFull] = useState(false)
  const days = profile.trainingDays
  const toggle = (d: Weekday) => {
    if (days.includes(d)) { setFull(false); onChange({ trainingDays: days.filter((x) => x !== d) }) }
    else if (days.length >= 6) setFull(true)
    else onChange({ trainingDays: [...days, d].sort((a, b) => a - b) })
  }
  return (
    <div>
      <div className="flex flex-col gap-1.5">
        {([0, 1, 2, 3, 4, 5, 6] as Weekday[]).map((d) => {
          const on = days.includes(d)
          return (
            <button key={d} type="button" aria-pressed={on} onClick={() => toggle(d)}
              className={`press title flex min-h-[56px] items-center justify-between rounded-[var(--radius-control)] px-5 text-[20px] ${on ? 'bg-ink text-bg' : 'bg-surface text-muted'}`}>
              {t.weekday(d)}{on && <Icon name="check" />}
            </button>
          )
        })}
      </div>
      <p className="label mt-4" role="status">{full ? t.onboarding.daysMax : days.length === 0 ? t.onboarding.daysNone : t.onboarding.daysCount(days.length)}</p>
    </div>
  )
}

export function MusclesStep({ profile, onChange }: StepProps) {
  const chosen = profile.dayMuscles
  const [open, setOpen] = useState<Weekday | null>(profile.trainingDays[0] ?? null)
  const s = t.onboarding
  const set = (d: Weekday, muscles: Muscle[]) => onChange({ dayMuscles: { ...chosen, [d]: muscles } })
  const unused = chosen ? MUSCLES.filter((m) => !profile.trainingDays.some((d) => chosen[d]?.includes(m))) : []
  return (
    <div>
      <Segmented label={s.musclesMode} value={chosen ? 'zelf' : 'app'} options={[{ value: 'zelf', label: s.musclesOwn }, { value: 'app', label: s.musclesAuto }]}
        onChange={(v) => { if ((v === 'zelf') !== Boolean(chosen)) onChange({ dayMuscles: v === 'zelf' ? syncDayMuscles({ ...profile, dayMuscles: {} }).dayMuscles : null }) }} />
      <p className="mt-3 text-[15px] text-muted">{chosen ? s.musclesOwnHint : s.musclesAutoHint}</p>
      {chosen && (
        <ul className="mt-4 flex flex-col gap-1.5">
          {profile.trainingDays.map((d) => {
            const muscles = chosen[d] ?? []
            const expanded = open === d
            return (
              <li key={d} className="rounded-[18px] bg-surface">
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : d)} className="press flex min-h-[84px] w-full items-center gap-4 px-4 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="title block text-[20px]">{t.weekday(d)}</span>
                    <span className={`mt-1 block text-[14px] ${muscles.length === 0 ? 'text-ink' : 'text-muted'}`}>{muscles.length === 0 ? s.musclesEmpty : t.muscleList(MUSCLES.filter((m) => muscles.includes(m)))}</span>
                  </span>
                  <BodyMap primary={muscles} className="h-[68px] shrink-0" label="" />
                </button>
                {expanded && (
                  <div role="group" aria-label={t.weekday(d)} className="grid grid-cols-2 gap-1.5 px-3 pb-3">
                    {MUSCLES.map((m) => {
                      const on = muscles.includes(m)
                      return (
                        <button key={m} type="button" aria-pressed={on} onClick={() => set(d, on ? muscles.filter((x) => x !== m) : [...muscles, m])}
                          className={`press flex min-h-[52px] items-center justify-between gap-1 rounded-[var(--radius-control)] px-3 text-left text-[15px] font-[650] ${on ? 'bg-ink text-bg' : 'bg-raised text-muted'}`}>
                          {t.muscle(m)}{on && <Icon name="check" size={18} className="shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {unused.length > 0 && <p className="label mt-4" role="status">{s.musclesUnused(unused)}</p>}
    </div>
  )
}

const REP_RANGES = [[6, 10], [8, 12], [10, 15]] as const

function RepsChoice({ profile, onChange }: StepProps) {
  const range = profile.repRange
  return (
    <section>
      <h2 className="title mb-3 text-[19px]">{t.onboarding.reps}</h2>
      <Segmented label={t.onboarding.reps} value={range ? range.min : 0} onChange={(min) => { const r = REP_RANGES.find((x) => x[0] === min); onChange({ repRange: r ? { min: r[0], max: r[1] } : null }) }}
        options={[{ value: 0, label: t.onboarding.repsAuto }, ...REP_RANGES.map(([min, max]) => ({ value: min as number, label: t.onboarding.repsRange(min, max) }))]} />
      <p className="mt-3 text-[15px] text-muted">{range ? t.onboarding.repsHint(range.min, range.max) : t.onboarding.repsAutoHint}</p>
    </section>
  )
}

export function ExperienceStep({ profile, onChange }: StepProps) {
  return (
    <div role="radiogroup" aria-label={t.profile.experience} className="flex flex-col gap-2">
      {(['beginner', 'gemiddeld', 'gevorderd'] as Experience[]).map((e) => (
        <Choice key={e} selected={profile.experience === e} onClick={() => onChange({ experience: e })} title={t.experience[e][0]} hint={t.experience[e][1]} />
      ))}
    </div>
  )
}

const samePreset = (a: Equipment[], b: Equipment[]) => a.length === b.length && a.every((x) => b.includes(x))

function PresetStep({ profile, onChange }: StepProps) {
  return (
    <div role="radiogroup" aria-label={t.profile.equipment} className="flex flex-col gap-2">
      {(Object.keys(PRESETS) as PresetId[]).map((id) => (
        <Choice key={id} selected={samePreset(profile.equipment, PRESETS[id])} onClick={() => onChange({ equipment: PRESETS[id] })} title={t.presets[id][0]} hint={t.presets[id][1]} />
      ))}
    </div>
  )
}

export function PlaceStep(props: StepProps) {
  return <div className="flex flex-col gap-7"><PresetStep {...props} /><EquipmentStep {...props} /></div>
}

function EquipmentStep({ profile, onChange }: StepProps) {
  const have = profile.equipment
  return (
    <div>
      <p className="label mb-3" role="status">{t.onboarding.equipmentCount(have.length)}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {EQUIPMENT.map((e) => {
          const on = have.includes(e)
          return (
            <button key={e} type="button" aria-pressed={on} onClick={() => onChange({ equipment: on ? have.filter((x) => x !== e) : EQUIPMENT.filter((x) => x === e || have.includes(x)) })}
              className={`press relative flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-1 text-center text-[13px] leading-tight font-[620] ${on ? 'bg-ink text-bg' : 'bg-surface text-muted'}`}>
              <GearIcon gear={e} />
              {t.equipment(e)}
              {on && <span className="absolute top-2 right-2"><Icon name="check" size={16} /></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Bij zelf gekozen dagen alleen de spiergroepen die aan bod komen. */
export const usedMuscles = (p: Profile): Muscle[] => MUSCLES.filter((m) => !p.dayMuscles || p.trainingDays.some((d) => p.dayMuscles?.[d]?.includes(m)))

const uniform = (p: Profile): number | null => {
  const values = new Set(usedMuscles(p).map((m) => p.perMuscle[m]))
  return values.size === 1 ? [...values][0]! : null
}

export function CountsStep({ profile, prefs = [], onChange }: StepProps & { prefs?: ExercisePrefs[] }) {
  const longest = useMemo(() => measureLongest(profile, prefs), [profile, prefs])
  const shortages = useMemo(() => {
    const worst = new Map<string, { muscle: (typeof MUSCLES)[number]; found: number }>()
    for (const s of previewProgram(profile, prefs).days.flatMap((d) => d.shortages)) {
      if (!worst.has(s.muscle) || worst.get(s.muscle)!.found > s.found) worst.set(s.muscle, s)
    }
    return [...worst.values()]
  }, [profile, prefs])
  return (
    <div>
      <RepsChoice profile={profile} onChange={onChange} />
      <h2 className="title mt-8 mb-3 text-[19px]">{t.onboarding.perMuscle}</h2>
      <Segmented label={t.onboarding.perMuscle} value={uniform(profile)} onChange={(n) => onChange({ perMuscle: allMuscles(n) })} options={[1, 2, 3].map((n) => ({ value: n, label: t.onboarding.all(n) }))} />
      <div className="mt-4 flex items-baseline justify-between"><span className="label">{t.onboarding.longest}</span><span className="title text-[18px]" role="status">{t.about(longest)}</span></div>
      <ul className="mt-2">
        {usedMuscles(profile).map((m) => (
          <li key={m} className="flex min-h-[56px] items-center justify-between">
            <span className="text-[17px] font-[620]">{t.muscle(m)}</span>
            <Stepper label={t.muscle(m)} value={profile.perMuscle[m]} min={1} max={4} onChange={(n) => onChange({ perMuscle: { ...profile.perMuscle, [m]: n } })} />
          </li>
        ))}
      </ul>
      {shortages.length > 0 && <ul className="mt-4 flex flex-col gap-1 text-[14px] text-muted">{shortages.map((s) => <li key={s.muscle}>{t.onboarding.shortage(s.muscle, s.found)}</li>)}</ul>}
    </div>
  )
}

export function applyFit(profile: Profile, s: FitSuggestion): Partial<Profile> {
  switch (s.type) {
    case 'spiergroep': return { perMuscle: { ...profile.perMuscle, [s.muscle]: s.to } }
    case 'alles': return { perMuscle: allMuscles(s.to) }
    case 'duur': return { maxMinutes: s.to }
    case 'alles-en-duur': return { perMuscle: allMuscles(s.to), maxMinutes: s.duration }
  }
}

export function DurationStep({ profile, prefs = [], onChange }: StepProps & { prefs?: ExercisePrefs[] }) {
  const measure = useMemo(() => (perMuscle: Profile['perMuscle']) => measureLongest(profile, prefs, perMuscle), [profile, prefs])
  const longest = useMemo(() => measure(profile.perMuscle), [measure, profile.perMuscle])
  const suggestion = useMemo(() => suggestFit(profile, measure), [profile, measure])
  return (
    <div>
      <div role="radiogroup" aria-label={t.profile.duration} className="grid grid-cols-2 gap-2">
        {DURATIONS.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={profile.maxMinutes === d} onClick={() => onChange({ maxMinutes: d })}
            className={`press flex min-h-[104px] flex-col items-start justify-between rounded-[18px] p-4 ${profile.maxMinutes === d ? 'bg-ink text-bg' : 'bg-surface text-muted'}`}>
            <span className="flex w-full justify-between"><span className="text-[14px] font-[620]">min</span>{profile.maxMinutes === d && <Icon name="check" size={20} />}</span>
            <span className="display text-[44px]">{d}</span>
          </button>
        ))}
      </div>
      <div className="mt-7" role="status">
        <span className="label">{t.onboarding.longest}</span>
        <p className="display mt-1 text-[40px]">{t.minutes(longest)}</p>
        {suggestion ? (
          <div className="mt-3">
            <p className="font-[620]">{t.onboarding.tooLong(longest - profile.maxMinutes)}</p>
            <p className="mt-1 text-muted">{t.fit(suggestion)} {t.onboarding.keepAnyway}</p>
            <Button className="mt-3" onClick={() => onChange(applyFit(profile, suggestion))}>{t.onboarding.apply}</Button>
          </div>
        ) : <p className="mt-2 text-muted">{longest <= profile.maxMinutes ? t.onboarding.fits : t.onboarding.tooLong(longest - profile.maxMinutes)}</p>}
      </div>
    </div>
  )
}
