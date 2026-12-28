import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { dayMinutes } from '../data/actions.ts'
import { daysComplete, defaultProfile, previewProgram, withDefaults, withoutOwnCounts } from '../data/defaults.ts'
import { getExercise } from '../data/exercises.ts'
import { actions, useAdvices, type AppData } from '../data/hooks.ts'
import { configFor } from '../engine/progression.ts'
import { MUSCLES, type ExercisePrefs, type Profile, type Program } from '../engine/types.ts'
import { FINE_STEP, loadFor, roundToExisting, withStep } from '../engine/weights.ts'
import { t } from '../i18n/nl.ts'
import { BodyMap } from '../ui/BodyMap.tsx'
import logo from '../ui/logo.svg'
import { Button, Confirm, IconButton, Numpad } from '../ui/controls.tsx'
import { requestPersistence } from '../ui/device.ts'
import { go } from '../ui/router.ts'
import { ExerciseRow, MuscleGroups } from './exerciseParts.tsx'
import { CountsStep, PlaceStep, Shortages, WeekStep } from './profileSteps.tsx'

const TOTAL = 4
const START_GOAL = { sets: 3, repMin: 10, repMax: 10 }

/** De vragen: eerst spiergroepen per dag, dan aantallen, plek en gewicht. Met `current` maakt een bestaande gebruiker een nieuw plan. */
export function Onboarding({ current: now }: { current?: Pick<AppData, 'profile' | 'prefs' | 'program'> }) {
  const [step, setStep] = useState(now ? 1 : 0)
  const [profile, setProfile] = useState<Profile>(() => {
    const p = now?.profile ?? defaultProfile()
    const goals = Object.fromEntries(MUSCLES.map((m) => [m, p.goals[m] ?? START_GOAL]))
    return p.dayMuscles ? { ...p, goals } : { ...p, goals, dayMuscles: {}, trainingDays: [] }
  })
  const [prefs] = useState(() => withoutOwnCounts(now?.prefs ?? []))
  const [touched, setTouched] = useState(Boolean(now?.profile.dayMuscles))
  const [weights, setWeights] = useState<Record<string, number>>({})
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const change = (patch: Partial<Profile>) => {
    const counts = touched || 'perMuscle' in patch
    setTouched(counts)
    setProfile((p) => withDefaults({ ...p, ...patch }, { counts, duration: false }))
  }
  const finish = async () => {
    if (now?.program.edited && !confirm) { setConfirm(true); return }
    setSaving(true)
    const planned = new Set(previewProgram(profile, prefs, now?.program).days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))
    await actions.savePlan(profile, Object.fromEntries(Object.entries(weights).filter(([id]) => planned.has(id))))
    void requestPersistence()
    go('vandaag', true)
  }
  const step_ = (title: string, hint: string, body: ReactNode) => ({ title, hint, body })
  const props = { profile, onChange: change }
  const o = t.onboarding
  const screens = [
    null,
    step_(o.muscles, o.musclesHint, <WeekStep {...props} />),
    step_(o.counts, o.countsHint, <CountsStep {...props} prefs={prefs} />),
    step_(o.equipment, o.equipmentHint, <PlaceStep {...props} />),
    step_(o.weights, o.weightsHint, step === TOTAL ? <WeightsStep profile={profile} prefs={prefs} previous={now?.program ?? null} weights={weights} onChange={(id, w) => setWeights((old) => ({ ...old, [id]: w }))} /> : null),
  ]
  const current = screens[step]

  if (!current) {
    return (
      <main className="flex min-h-dvh flex-col">
        <div className="relative flex min-h-[180px] flex-1 items-start justify-center overflow-hidden pt-safe">
          <BodyMap primary={['borst', 'schouders', 'rug']} secondary={['triceps', 'biceps']} view="voor" className="absolute top-[calc(20px+var(--safe-top))] h-[780px] max-w-none" label="" />
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-bg to-transparent" />
        </div>
        <div className="relative px-5 pb-[calc(20px+var(--safe-bottom))]">
          <img src={logo} alt="" className="mb-3 size-[76px] short:hidden" />
          <h1 className="display text-[clamp(44px,14vw,60px)]">{o.welcome}</h1>
          <p className="mt-4 text-muted">{o.welcomeText}</p>
          <h2 className="title mt-7 short:mt-4 text-[18px]">{o.safetyTitle}</h2>
          <p className="mt-1 text-[15px]">{o.safety}</p>
          <Button variant="primary" size="lg" className="mt-7 short:mt-4" onClick={() => setStep(1)}>{o.begin}</Button>
        </div>
      </main>
    )
  }

  const last = step === TOTAL
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 bg-bg pt-safe">
        <div className="flex items-center gap-2 px-2 py-1">
          <IconButton icon="back" label={t.back} onClick={() => (now && step === 1 ? go('profiel', true) : setStep(step - 1))} />
          <div className="flex flex-1 gap-1 pr-4" role="img" aria-label={o.progress(step, TOTAL)}>
            {Array.from({ length: TOTAL }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < step ? 'bg-ink' : 'bg-raised'}`} />)}
          </div>
        </div>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} className="flex-1 px-5 pb-6" initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.16 }} onAnimationStart={() => window.scrollTo(0, 0)}>
          <h1 className="display mt-3 text-[clamp(34px,10.4vw,44px)]">{current.title}</h1>
          <p className="mt-3 mb-6 text-muted">{current.hint}</p>
          {current.body}
        </motion.div>
      </AnimatePresence>
      <footer className="sticky bottom-0 bg-gradient-to-t from-bg from-75% to-transparent px-5 pt-6 pb-[calc(20px+var(--safe-bottom))]">
        <Button variant="primary" size="lg" disabled={!daysComplete(profile) || saving} onClick={() => (last ? void finish() : setStep(step + 1))}>{last ? o.finish : t.next}</Button>
      </footer>
      {confirm && !saving && <Confirm title={t.profile.rebuildTitle} text={t.profile.rebuildText} action={t.profile.rebuildConfirm} onClose={() => setConfirm(false)} onConfirm={() => void finish()} />}
    </main>
  )
}

interface WeightsProps { profile: Profile; prefs: ExercisePrefs[]; previous: Program | null; weights: Record<string, number>; onChange: (exerciseId: string, weight: number) => void }

/** Het plan per dag, met per oefening het gewicht dat je nu gebruikt. */
function WeightsStep({ profile, prefs, previous, weights, onChange }: WeightsProps) {
  const program = useMemo(() => previewProgram(profile, prefs, previous), [profile, prefs, previous])
  // Wie al traint, ziet het gewicht dat nu gepland staat.
  const planned = useAdvices(previous ? [...new Set(program.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))] : [])
  const [open, setOpen] = useState<string | null>(null)
  const editing = open ? getExercise(open) : null
  const band = editing?.weightMode === 'band'
  const valueOf = (id: string) => weights[id] ?? planned?.[id]?.weight ?? null
  const o = t.onboarding
  return (
    <div className="flex flex-col gap-8">
      {program.days.map((day) => (
        <section key={day.id}>
          <h2 className="title text-[28px]">{t.weekday(day.weekday!)}</h2>
          <p className="label mt-1 mb-3">{t.dayName(day)}, {t.about(dayMinutes(day, profile, prefs))}</p>
          <MuscleGroups className="" listClass="-mx-5 flex flex-col gap-1" items={day.exercises} setsOf={(p) => { const e = getExercise(p.exerciseId); return configFor(e, profile, prefs.find((x) => x.exerciseId === e.id)).sets }} render={(p) => {
              const e = getExercise(p.exerciseId)
              const c = configFor(e, profile, prefs.find((x) => x.exerciseId === e.id))
              const value = valueOf(e.id)
              const text = value === null ? null : t.weight(e, value)
              return (
                <ExerciseRow key={p.uid} tight exercise={e} meta={<>{t.exercise.plan(e, c.sets, c.repMin, c.repMax)}{e.weightMode === 'lichaam' && <span className="block">{o.noWeight}</span>}</>}
                  trailing={e.weightMode === 'lichaam' ? undefined : (
                    <button type="button" aria-label={o.weightLabel(e.name, text)} onClick={() => setOpen(e.id)} className={`press ml-2 min-h-[52px] min-w-[84px] shrink-0 rounded-[var(--radius-control)] bg-raised px-3 whitespace-nowrap ${text ? 'title text-[17px]' : 'text-[15px] font-[650]'}`}>{text ?? o.weightEmpty}</button>
                  )} />
              )
            }} />
        </section>
      ))}
      <Shortages program={program} />
      {editing && <Numpad key={editing.id} title={editing.name} unit={t.workout.weightUnit(editing)} initial={valueOf(editing.id)} decimals={!band} min={band ? 1 : 0} max={band ? 5 : 999} onClose={() => setOpen(null)}
        onSubmit={(v) => { onChange(editing.id, roundToExisting(v, withStep(profile.loadSteps[loadFor(editing, profile.equipment)], editing.weightMode === 'band' ? undefined : FINE_STEP))); setOpen(null) }} />}
    </div>
  )
}
