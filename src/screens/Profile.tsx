import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { exportCsv } from '../data/actions.ts'
import { daysComplete, syncDayMuscles } from '../data/defaults.ts'
import { DEFAULT_STEPS } from '../data/equipment.ts'
import { getExercise, hasExercise } from '../data/exercises.ts'
import { actions, useAppData } from '../data/hooks.ts'
import { BackupError, parseBackup, repo, type Backup } from '../data/repo.ts'
import { LOADS, type Load, type Profile as ProfileData } from '../engine/types.ts'
import { num, t } from '../i18n/nl.ts'
import { Button, Confirm, Sheet, Stepper, SubHeader, Toast, Toggle } from '../ui/controls.tsx'
import { download, supportsVibration, supportsWakeLock, useToday } from '../ui/device.ts'
import { FitTitle } from '../ui/FitTitle.tsx'
import { Icon } from '../ui/icons.tsx'
import { installPrompt, isIOS, isInstalled, useInstallable } from '../ui/install.ts'
import { go } from '../ui/router.ts'
import { CountsStep, DaysStep, DurationStep, ExperienceStep, MusclesStep, PlaceStep, usedMuscles } from './profileSteps.tsx'

function Row({ label, value, onClick }: { label: string; value?: string; onClick: () => void }) {
  return (
    <li><button type="button" onClick={onClick} className="press flex min-h-[60px] w-full items-center gap-3 px-5 py-2 text-left">
      <span className="flex-1">{label}</span>{value && <span className="max-w-[50%] text-right text-[15px] text-muted">{value}</span>}<Icon name="forward" size={18} className="text-muted" />
    </button></li>
  )
}
const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-9"><h2 className="title mb-1 px-5 text-[22px]">{title}</h2>{children}</section>

export function Profile() {
  const { profile, prefs } = useAppData()
  const [toast, setToast] = useState<string | null>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [sheet, setSheet] = useState<'wissen' | 'ios' | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const installable = useInstallable()
  const clearToast = useCallback(() => setToast(null), [])
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersisted) }, [])
  const update = (patch: Partial<ProfileData>) => void actions.saveProfile({ ...profile, ...patch })
  const p = t.profile
  const counts = new Set(usedMuscles(profile).map((m) => profile.perMuscle[m]))
  const reps = profile.repRange ? `, ${t.onboarding.repsRange(profile.repRange.min, profile.repRange.max)}` : ''
  const stamp = useToday()

  const read = async (f: File | undefined) => {
    if (!f) return
    try { setPending(parseBackup(await f.text())) } catch (e) { setToast(e instanceof BackupError && e.kind === 'nieuwer' ? p.importNewer : p.importBad) }
    if (file.current) file.current.value = ''
  }

  return (
    <main className="pt-safe pb-10">
      <h1 className="display px-5 pt-5 text-[44px]">{p.title}</h1>
      <Group title={p.training}>
        <ul>
          <Row label={p.days} value={profile.trainingDays.map(t.weekdayShort).join(', ')} onClick={() => go('profiel/dagen')} />
          <Row label={p.muscles} value={profile.dayMuscles ? t.onboarding.musclesOwn : t.onboarding.musclesAuto} onClick={() => go('profiel/spiergroepen')} />
          <Row label={p.experience} value={t.experience[profile.experience][0]} onClick={() => go('profiel/ervaring')} />
          <Row label={p.equipment} value={t.onboarding.equipmentCount(profile.equipment.length)} onClick={() => go('profiel/apparaten')} />
          <Row label={p.counts} value={(counts.size === 1 ? String([...counts][0]) : `${Math.min(...counts)} tot ${Math.max(...counts)}`) + reps} onClick={() => go('profiel/oefeningen')} />
          <Row label={p.duration} value={t.minutes(profile.maxMinutes)} onClick={() => go('profiel/duur')} />
          <Row label={p.steps} onClick={() => go('profiel/gewichten')} />
          <Row label={p.restTimes} value={`${profile.sets} x, ${t.clock(profile.restCompound)}`} onClick={() => go('profiel/rust')} />
          <Row label={p.hidden} value={String(prefs.filter((x) => x.excluded || x.replacedBy).length)} onClick={() => go('profiel/verborgen')} />
        </ul>
      </Group>
      <Group title={p.during}>
        <div className="px-5">
          <Toggle label={p.sound} checked={profile.sound} onChange={(sound) => update({ sound })} />
          <Toggle label={p.vibration} checked={profile.vibration && supportsVibration} disabled={!supportsVibration} hint={supportsVibration ? undefined : p.notSupported} onChange={(vibration) => update({ vibration })} />
          <Toggle label={p.keepAwake} checked={profile.keepAwake && supportsWakeLock} disabled={!supportsWakeLock} hint={supportsWakeLock ? undefined : p.notSupported} onChange={(keepAwake) => update({ keepAwake })} />
        </div>
      </Group>
      <Group title={p.data}>
        <p className="px-5 pb-3 text-[15px] text-muted">{p.dataHint} {persisted === null ? '' : persisted ? p.persisted : p.notPersisted}</p>
        <ul>
          {!isInstalled() && (installable || isIOS) && <Row label={p.install} onClick={() => (isIOS ? setSheet('ios') : void installPrompt())} />}
          <Row label={p.exportJson} onClick={() => void repo.exportAll().then((b) => { download(`sport-control-${stamp}.json`, 'application/json', JSON.stringify(b)); setToast(p.exported) })} />
          <Row label={p.exportCsv} onClick={() => void exportCsv(repo).then((csv) => { download(`sport-control-${stamp}.csv`, 'text/csv;charset=utf-8', csv); setToast(p.exported) })} />
          <Row label={p.import} onClick={() => file.current?.click()} />
          <Row label={p.wipe} onClick={() => setSheet('wissen')} />
        </ul>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label={p.import} tabIndex={-1} onChange={(e) => void read(e.target.files?.[0])} />
      </Group>
      <footer className="label mt-9 flex flex-col gap-3 px-5"><p>{p.safety}</p><p>{p.credit}</p><p>{t.app}. {p.version(__APP_VERSION__)}</p></footer>

      {sheet === 'wissen' && <Confirm title={p.wipeTitle} text={p.wipeText} action={p.wipeConfirm} onClose={() => setSheet(null)} onConfirm={() => void repo.wipe().then(() => go('', true))} />}
      {sheet === 'ios' && <Sheet title={p.install} onClose={() => setSheet(null)}><p className="text-muted">{p.installIos}</p></Sheet>}
      {pending && <Confirm title={p.importTitle} text={p.importText(pending.data.sessions.length, pending.data.sets.length)} action={p.importConfirm} onClose={() => setPending(null)}
        onConfirm={() => void repo.importAll(pending).then(() => { setPending(null); setToast(p.importDone) })} />}
      {toast && <Toast message={toast} onDone={clearToast} />}
    </main>
  )
}

export type SettingId = 'dagen' | 'spiergroepen' | 'ervaring' | 'apparaten' | 'oefeningen' | 'duur' | 'gewichten' | 'rust' | 'verborgen'

export function ProfileSetting({ id }: { id: SettingId }) {
  const { profile, prefs, program } = useAppData()
  const [draft, setDraft] = useState(profile)
  const [confirm, setConfirm] = useState(false)
  const p = t.profile
  const change = (patch: Partial<ProfileData>) => setDraft((d) => syncDayMuscles({ ...d, ...patch }))
  const leave = () => go('profiel', true)
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile)
  const differs = (key: keyof ProfileData) => JSON.stringify(draft[key]) !== JSON.stringify(profile[key])
  const rebuild = differs('equipment') || differs('experience') || differs('perMuscle') || differs('dayMuscles') || draft.trainingDays.length !== profile.trainingDays.length

  const save = async (confirmed = false) => {
    if (rebuild && program.edited && !confirmed) { setConfirm(true); return }
    await actions.applyProfile(draft, rebuild)
    leave()
  }
  const props = { profile: draft, onChange: change }
  const screens: Record<SettingId, [string, ReactNode]> = {
    dagen: [p.days, <div className="flex flex-col gap-9"><DaysStep {...props} />{draft.dayMuscles && draft.trainingDays.length > 0 && <section><h2 className="title mb-3 text-[22px]">{p.muscles}</h2><MusclesStep {...props} /></section>}</div>],
    spiergroepen: [p.muscles, <MusclesStep {...props} />],
    ervaring: [p.experience, <ExperienceStep {...props} />],
    apparaten: [p.equipment, <PlaceStep {...props} />],
    oefeningen: [p.counts, <CountsStep {...props} prefs={prefs} />],
    duur: [p.duration, <DurationStep {...props} prefs={prefs} />],
    gewichten: [p.steps, <Steps {...props} />],
    rust: [p.restTimes, <RestTimes {...props} />],
    verborgen: [p.hidden, <Hidden />],
  }
  const [title, body] = screens[id]
  return (
    <main className="flex min-h-dvh flex-col">
      <SubHeader onBack={leave} />
      <div className="flex-1 px-5 pb-6"><FitTitle max={42} className="mt-2 mb-7" text={title} />{body}</div>
      {id !== 'verborgen' && <footer className="sticky bottom-0 bg-gradient-to-t from-bg from-75% to-transparent px-5 pt-6 pb-[calc(20px+var(--safe-bottom))]"><Button variant="primary" size="lg" disabled={!dirty || !daysComplete(draft)} onClick={() => void save()}>{t.save}</Button></footer>}
      {confirm && <Confirm title={p.rebuildTitle} text={p.rebuildText} action={p.rebuildConfirm} onClose={() => setConfirm(false)} onConfirm={() => void save(true)} />}
    </main>
  )
}

function Steps({ profile, onChange }: { profile: ProfileData; onChange: (p: Partial<ProfileData>) => void }) {
  const set = (load: Load, patch: { step?: number; min?: number }) => onChange({ loadSteps: { ...profile.loadSteps, [load]: { ...profile.loadSteps[load], ...patch } } })
  const isBar = (l: Load) => l === 'halterstang' || l === 'ez-stang' || l === 'smith'
  return (
    <div>
      <p className="mb-5 text-muted">{t.profile.stepsHint}</p>
      <ul className="flex flex-col gap-6">
        {LOADS.filter((l) => l !== 'banden').map((l) => {
          const s = profile.loadSteps[l]
          const inc = DEFAULT_STEPS[l].step >= 4 ? 1 : 0.25
          return (
            <li key={l}>
              <h2 className="title text-[19px]">{t.load(l)}{l === 'dumbbells' && <span className="label ml-2">{t.profile.perHand}</span>}</h2>
              <div className="flex min-h-14 items-center justify-between"><span className="text-muted">{t.profile.stepSize}</span><Stepper label={`${t.load(l)}, ${t.profile.stepSize}`} value={s.step} min={inc} max={20} step={inc} format={(v) => `${num(v)} kg`} onChange={(step) => set(l, { step })} /></div>
              {l !== 'lichaam' && <div className="flex min-h-14 items-center justify-between"><span className="text-muted">{isBar(l) ? t.profile.stepBar : t.profile.stepMin}</span><Stepper label={`${t.load(l)}, ${isBar(l) ? t.profile.stepBar : t.profile.stepMin}`} value={s.min} min={isBar(l) ? 0 : 0.5} max={60} step={0.5} format={(v) => `${num(v)} kg`} onChange={(min) => set(l, { min })} /></div>}
            </li>
          )
        })}
      </ul>
      <p className="label mt-6">{t.profile.stepsFixed}</p>
    </div>
  )
}

function RestTimes({ profile, onChange }: { profile: ProfileData; onChange: (p: Partial<ProfileData>) => void }) {
  return (
    <div>
      {([[t.profile.sets, 'sets', 1, 6, 1, String], [t.profile.restCompound, 'restCompound', 30, 300, 15, t.clock], [t.profile.restIsolation, 'restIsolation', 15, 300, 15, t.clock]] as const).map(([label, key, min, max, step, format]) => (
        <div key={key} className="flex min-h-[64px] items-center justify-between"><span>{label}</span><Stepper label={label} value={profile[key]} min={min} max={max} step={step} format={format} onChange={(v) => onChange({ [key]: v })} /></div>
      ))}
      <p className="label mt-3">{t.profile.restHint}</p>
    </div>
  )
}

function Hidden() {
  const { prefs } = useAppData()
  const list = prefs.filter((p) => (p.excluded || p.replacedBy) && hasExercise(p.exerciseId))
  if (list.length === 0) return <p className="text-muted">{t.profile.hiddenEmpty}</p>
  return (
    <ul>
      {list.map((p) => (
        <li key={p.exerciseId} className="flex min-h-[72px] items-center justify-between gap-4">
          <span><span className="block font-[680]">{getExercise(p.exerciseId).name}</span><span className="label">{p.excluded ? t.profile.hiddenNever : t.profile.hiddenBy(getExercise(p.replacedBy!).name)}</span></span>
          <Button className="shrink-0" onClick={() => void actions.restoreExercise(p.exerciseId)}>{t.profile.restore}</Button>
        </li>
      ))}
    </ul>
  )
}
