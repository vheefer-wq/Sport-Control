import { MotionConfig } from 'motion/react'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { AppDataContext, useAppData, useLoadAppData } from './data/hooks.ts'
import { repo } from './data/repo.ts'
import { t } from './i18n/nl.ts'
import { Onboarding } from './screens/Onboarding.tsx'
import { Profile, ProfileSetting, type SettingId } from './screens/Profile.tsx'
import { Progress } from './screens/Progress.tsx'
import { DayPlan, Schema } from './screens/Schema.tsx'
import { Summary } from './screens/Summary.tsx'
import { Today } from './screens/Today.tsx'
import { ExerciseProgress, Weights } from './screens/Weights.tsx'
import { Workout } from './screens/Workout.tsx'
import { Button } from './ui/controls.tsx'
import { requestPersistence } from './ui/device.ts'
import { Icon } from './ui/icons.tsx'
import { go, useRoute } from './ui/router.ts'

const TABS = ['vandaag', 'schema', 'gewichten', 'voortgang', 'profiel'] as const
const SETTINGS: SettingId[] = ['spiergroepen', 'ervaring', 'apparaten', 'oefeningen', 'duur', 'gewichten', 'rust', 'verborgen']

export function App() {
  const { ready, data } = useLoadAppData()
  // Hier, zodat de app al vanaf de eerste keer openen offline werkt, ook tijdens de vragen.
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | undefined>()
  const { needRefresh: [updateReady], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_, r) => setRegistration(r) })
  // Een app op het beginscherm wordt zelden echt herladen. Kijk daarom bij elk openen of er iets nieuws is.
  useEffect(() => {
    if (!registration) return
    const check = () => { if (!document.hidden && navigator.onLine) registration.update().catch(() => undefined) }
    const timer = setInterval(check, 15 * 60_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [registration])
  useEffect(() => { if (ready) document.getElementById('splash')?.remove() }, [ready])
  const hasData = data !== null
  useEffect(() => { if (hasData) void requestPersistence() }, [hasData])
  if (!ready) return null
  return (
    <MotionConfig reducedMotion="user">
      <Guard>
        <div className="mx-auto min-h-dvh max-w-[560px]">
          {data ? <AppDataContext.Provider value={data}><Router onUpdate={updateReady ? () => void updateServiceWorker(true) : null} /></AppDataContext.Provider> : <Onboarding />}
        </div>
      </Guard>
    </MotionConfig>
  )
}

function Router({ onUpdate }: { onUpdate: (() => void) | null }) {
  const { active, profile, prefs, program } = useAppData()
  const [section = 'vandaag', detail] = useRoute()
  const path = `${section}/${detail ?? ''}`
  useEffect(() => { window.scrollTo(0, 0) }, [path])
  const lost = section === 'training' && !active
  useEffect(() => {
    if (!lost) return
    // Vlak na Start loopt deze lijst nog achter; vraag het na voordat we wegsturen.
    let stopped = false
    void repo.getActiveSession().then((s) => { if (!stopped && !s) go('vandaag', true) })
    return () => { stopped = true }
  }, [lost])

  // Een nieuwe versie gaat er vanzelf in, maar nooit tijdens een training of halverwege een keuze.
  const busy = active !== null || section === 'training' || section === 'plan' || (section === 'profiel' && detail !== undefined)
  const waiting = onUpdate !== null && !busy
  const update = useRef(onUpdate)
  useEffect(() => { update.current = onUpdate })
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => {
      if (document.querySelector('dialog[open]')) return
      clearInterval(timer)
      update.current?.()
    }, 700)
    return () => clearInterval(timer)
  }, [waiting])

  if (section === 'training') return active ? <Workout session={active} /> : null
  if (section === 'resultaat' && detail) return <Summary key={detail} sessionId={detail} />
  if (section === 'plan') return <Onboarding current={{ profile, prefs, program }} />
  if (section === 'profiel' && SETTINGS.includes(detail as SettingId)) return <ProfileSetting key={detail} id={detail as SettingId} />

  const tab = TABS.find((x) => x === section) ?? 'vandaag'
  const isDate = /^\d{4}-\d\d-\d\d$/.test(detail ?? '')
  return (
    <>
      <div className="pb-[calc(72px+var(--safe-bottom))]">
        {tab === 'vandaag' && <Today />}
        {tab === 'schema' && (isDate ? <DayPlan key={detail} date={detail!} /> : <Schema />)}
        {tab === 'gewichten' && (detail ? <ExerciseProgress key={detail} id={detail} /> : <Weights />)}
        {tab === 'voortgang' && (detail ? <ExerciseProgress key={detail} id={detail} /> : <Progress />)}
        {tab === 'profiel' && <Profile />}
      </div>
      {onUpdate && active && <UpdateBar onUpdate={onUpdate} />}
      <nav aria-label={t.tabs.label} className="fixed inset-x-0 bottom-0 z-20 bg-bg pb-safe">
        <ul className="mx-auto flex max-w-[560px]">
          {TABS.map((x) => (
            <li key={x} className="flex-1">
              <button type="button" aria-current={x === tab ? 'page' : undefined} onClick={() => go(x)} className={`press flex min-h-[68px] w-full flex-col items-center justify-center gap-1 text-[12px] font-[650] ${x === tab ? 'text-ink' : 'text-muted'}`}>
                <Icon name={x} size={25} />{t.tabs[x]}
                <span className={`h-[3px] w-5 rounded-full ${x === tab ? 'bg-ink' : 'bg-transparent'}`} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}

/** Blijft staan zolang er een training loopt; daarna gaat de nieuwe versie er vanzelf in. */
function UpdateBar({ onUpdate }: { onUpdate: () => void }) {
  return (
    <div className="fixed inset-x-4 bottom-[calc(80px+var(--safe-bottom))] z-20 mx-auto flex max-w-[528px] items-center justify-between rounded-[var(--radius-control)] bg-raised py-2 pr-2 pl-5" role="status">
      {t.update.ready}<Button className="!bg-ink !text-bg" onClick={onUpdate}>{t.update.reload}</Button>
    </div>
  )
}

/** Vangt fouten en geweigerde opslag, zodat een probleem nooit stil blijft. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean; storage: boolean }> {
  override state = { failed: false, storage: false }
  static getDerivedStateFromError() { return { failed: true } }
  private onReject = (e: PromiseRejectionEvent) => {
    const name = (e.reason as { name?: string } | null)?.name ?? ''
    if (/Quota|Abort|Transaction|DatabaseClosed|OpenFailed/.test(name)) this.setState({ storage: true })
  }
  override componentDidMount() { window.addEventListener('unhandledrejection', this.onReject) }
  override componentWillUnmount() { window.removeEventListener('unhandledrejection', this.onReject) }
  override render() {
    if (this.state.failed) {
      return <main className="flex min-h-dvh flex-col justify-end p-5"><h1 className="display text-[44px]">{t.error.title}</h1><p className="mt-3 mb-6 text-muted">{t.error.text}</p><Button variant="primary" size="lg" onClick={() => window.location.reload()}>{t.error.reload}</Button></main>
    }
    return <>{this.props.children}{this.state.storage && <button type="button" role="alert" onClick={() => this.setState({ storage: false })} className="fixed inset-x-4 top-[calc(12px+var(--safe-top))] z-50 rounded-[var(--radius-control)] bg-ink p-4 text-left font-[650] text-bg">{t.error.storage}</button>}</>
  }
}
