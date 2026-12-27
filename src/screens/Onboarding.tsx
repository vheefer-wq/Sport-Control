import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { dayMinutes } from '../data/actions.ts'
import { daysComplete, defaultProfile, previewProgram, withDefaults } from '../data/defaults.ts'
import { actions } from '../data/hooks.ts'
import type { Profile } from '../engine/types.ts'
import { t } from '../i18n/nl.ts'
import { bestView, BodyMap } from '../ui/BodyMap.tsx'
import { Button, IconButton } from '../ui/controls.tsx'
import { requestPersistence } from '../ui/device.ts'
import { go } from '../ui/router.ts'
import { CountsStep, DaysStep, DurationStep, ExperienceStep, MusclesStep, PlaceStep } from './profileSteps.tsx'

const TOTAL = 7

export function Onboarding() {
  const [step, setStep] = useState(0)
  const [profile, setProfile] = useState<Profile>(() => withDefaults({ ...defaultProfile(), dayMuscles: {} }, { counts: false, duration: false }))
  const [touched, setTouched] = useState({ muscles: false, counts: false, duration: false })
  const [saving, setSaving] = useState(false)

  const change = (patch: Partial<Profile>) => {
    const marks = { muscles: touched.muscles || 'dayMuscles' in patch, counts: touched.counts || 'perMuscle' in patch, duration: touched.duration || 'maxMinutes' in patch }
    setTouched(marks)
    setProfile((p) => withDefaults({ ...p, ...patch }, marks))
  }
  const finish = async () => {
    setSaving(true)
    await actions.saveProfileAndRebuild(profile)
    void requestPersistence()
    go('vandaag', true)
  }
  const step_ = (title: string, hint: string, body: ReactNode) => ({ title, hint, body })
  const props = { profile, onChange: change }
  const o = t.onboarding
  const screens = [
    null,
    step_(o.days, o.daysHint, <DaysStep {...props} />),
    step_(o.muscles, o.musclesHint, <MusclesStep {...props} />),
    step_(o.experience, o.experienceHint, <ExperienceStep {...props} />),
    step_(o.equipment, o.equipmentHint, <PlaceStep {...props} />),
    step_(o.counts, o.countsHint, <CountsStep {...props} />),
    step_(o.duration, o.durationHint, <DurationStep {...props} />),
    step_(o.week, o.weekHint, step === TOTAL ? <WeekPreview profile={profile} /> : null),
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
          <IconButton icon="back" label={t.back} onClick={() => setStep(step - 1)} />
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
        <Button variant="primary" size="lg" disabled={(step === 1 ? profile.trainingDays.length === 0 : !daysComplete(profile)) || saving} onClick={() => (last ? void finish() : setStep(step + 1))}>{last ? o.finish : t.next}</Button>
      </footer>
    </main>
  )
}

function WeekPreview({ profile }: { profile: Profile }) {
  const program = previewProgram(profile)
  let index = 0
  return (
    <ul>
      {([0, 1, 2, 3, 4, 5, 6] as const).map((d) => {
        const day = profile.trainingDays.includes(d) ? (program.days.find((x) => x.weekday === d) ?? program.days[index++ % program.days.length]) : undefined
        return (
          <li key={d} className="flex min-h-[64px] items-center gap-4">
            <span className={`title w-9 text-[18px] ${day ? '' : 'text-muted'}`}>{t.weekdayShort(d)}</span>
            {day ? (
              <span className="flex-1"><span className="title block text-[22px]">{t.dayName(day)}</span><span className="label">{t.exercises(day.exercises.length)}, {t.about(dayMinutes(day, profile, []))}</span></span>
            ) : <span className="flex-1 text-muted">{t.schema.rest}</span>}
            {day && <BodyMap primary={day.muscles} view={bestView(day.muscles)} className="h-[60px]" label="" />}
          </li>
        )
      })}
    </ul>
  )
}
