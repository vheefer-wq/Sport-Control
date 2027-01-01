'use client'
import { Bookmark, Flag, ListFilter, LogOut, MoonStar, RefreshCw, Sparkles, Star, Sun } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'

export async function call<T = Record<string, unknown>>(path: string, method: string, body?: unknown): Promise<T> {
  let res: Response
  try { res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }) } catch { throw new Error('Geen verbinding. Probeer het opnieuw.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Er ging iets mis')
  return data as T
}
/** Voert een actie uit en ververst daarna de gegevens op het scherm. */
export function useAction() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [pending, start] = useTransition()
  const run = async <T,>(fn: () => Promise<T>, refresh = true): Promise<T | undefined> => {
    setBusy(true); setError(null)
    try { const r = await fn(); if (refresh) start(() => router.refresh()); return r } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return { run, busy: busy || pending, error }
}
export const Err = ({ text }: { text: string | null }) => text && <p role="alert" className="mt-2 text-sm text-bad">{text}</p>

export function Switch({ on, label, note, path, body, disabled }: { on: boolean; label: ReactNode; note?: ReactNode; path: string; body: Record<string, unknown>; disabled?: boolean }) {
  const [value, setValue] = useState(on), { run, error } = useAction()
  const change = async () => { const next = !value; setValue(next); if (!(await run(() => call(path, 'PUT', { ...body, enabled: next })))) setValue(!next) }
  return <div><label className="flex min-h-12 items-center justify-between gap-4 py-1.5"><span className="min-w-0"><span className="block text-sm">{label}</span>{note && <span className="block text-xs text-soft">{note}</span>}</span>
    <input type="checkbox" role="switch" checked={value} disabled={disabled} onChange={change} className="peer sr-only" />
    <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-full border border-soft bg-raised transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-[18px] after:rounded-full after:bg-soft after:transition-transform peer-checked:border-accent peer-checked:bg-accent peer-checked:after:translate-x-4 peer-checked:after:bg-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" /></label><Err text={error} /></div>
}

export function ModelActions({ id, name, follow, favorite, later, compact }: { id: string; name: string; follow: string | null; favorite: boolean; later: boolean; compact?: boolean }) {
  const { run, busy, error } = useAction(), set = (b: object) => run(() => call('/api/models/prefs', 'PUT', { id, ...b }))
  const icon = (on: boolean, Icon: typeof Star, label: string, b: object) => <button type="button" disabled={busy} aria-pressed={on} aria-label={`${label}: ${name}`} title={label} onClick={() => set(b)} className={`btn !px-3 ${on ? 'border-accent text-accent' : 'text-soft'}`}><Icon className="size-4" fill={on ? 'currentColor' : 'none'} aria-hidden />{!compact && label}</button>
  return <div><div className="flex flex-wrap gap-2">
    <label className="sr-only" htmlFor={`volg-${id}`}>{name} volgen</label>
    <select id={`volg-${id}`} disabled={busy} value={follow ?? ''} onChange={(e) => set({ follow: e.target.value || null })} className="field !w-auto !text-sm"><option value="">Neutraal</option><option value="volgen">Volgen</option><option value="niet_volgen">Niet volgen</option></select>
    {icon(favorite, Star, 'Favoriet', { favorite: !favorite })}{icon(later, Bookmark, 'Later bekijken', { later: !later })}
  </div><Err text={error} /></div>
}

/** Op de telefoon ingeklapt, zodat de lijst meteen in beeld is. */
export function Filters({ active, children }: { active: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <><button type="button" className="btn mb-4 w-full sm:hidden" aria-expanded={open} onClick={() => setOpen(!open)}><ListFilter className="size-4" aria-hidden />Zoeken en filteren{active > 0 && ` (${active} actief)`}</button><div className={open ? '' : 'hidden sm:block'}>{children}</div></>
}

export function SyncButton({ running }: { running: boolean }) {
  const router = useRouter(), [busy, setBusy] = useState(running), [step, setStep] = useState(''), [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!busy) return
    const t = setInterval(async () => {
      try {
        const { run } = await call<{ run: { status: string; steps: { name: string }[] } | null }>('/api/sync', 'GET')
        if (run?.status === 'bezig') setStep(run.steps.at(-1)?.name ?? '')
        else { setBusy(false); setStep(''); router.refresh() }
      } catch { /* volgende keer weer */ }
    }, 2500)
    return () => clearInterval(t)
  }, [busy, router])
  return <div><button type="button" className="btn" disabled={busy} onClick={async () => { setError(null); setBusy(true); try { await call('/api/sync', 'POST') } catch (e) { setError((e as Error).message); setBusy(false) } }}><RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} aria-hidden />{busy ? 'Bezig…' : 'Nu synchroniseren'}</button><p aria-live="polite" className="text-xs text-soft">{step}</p><Err text={error} /></div>
}
export function ThemeButton() {
  const [light, setLight] = useState(false)
  useEffect(() => { const t = setTimeout(() => setLight(document.documentElement.dataset.theme === 'light')); return () => clearTimeout(t) }, [])
  const Icon = light ? MoonStar : Sun
  return <button type="button" className="btn !px-3" aria-label={light ? 'Donkere weergave' : 'Lichte weergave'} onClick={() => { const t = light ? 'dark' : 'light'; document.documentElement.dataset.theme = t; document.cookie = `thema=${t};path=/;max-age=31536000;samesite=lax`; setLight(!light) }}><Icon className="size-4" aria-hidden /></button>
}
export const LogoutButton = () => <button type="button" className="btn !px-3" aria-label="Uitloggen" onClick={async () => { await call('/api/auth', 'DELETE').catch(() => {}); location.href = '/login' }}><LogOut className="size-4" aria-hidden /></button>

export function ReadMarker({ id, read }: { id: string; read: boolean }) {
  const done = useRef(read), router = useRouter()
  useEffect(() => { if (!done.current) { done.current = true; call(`/api/events/${id}`, 'PUT', { read: true }).then(() => router.refresh()).catch(() => {}) } }, [id, router])
  const { run, busy } = useAction()
  return <button type="button" className="btn" disabled={busy} onClick={() => run(() => call(`/api/events/${id}`, 'PUT', { read: !read }))}>{read ? 'Markeer als ongelezen' : 'Markeer als gelezen'}</button>
}
export function ExplainButton({ id }: { id: string }) {
  const { run, busy, error } = useAction()
  return <div><button type="button" className="btn-main" disabled={busy} onClick={() => run(() => call(`/api/events/${id}`, 'POST'))}><Sparkles className="size-4" aria-hidden />{busy ? 'Uitleg maken…' : 'Maak Nederlandse uitleg'}</button><Err text={error} /></div>
}
export function ReportButton({ type, id }: { type: string; id: string }) {
  const [message, setMessage] = useState(''), [sent, setSent] = useState(false), { run, busy, error } = useAction()
  if (sent) return <p role="status" className="text-sm text-soft">Melding bewaard. Je vindt hem bij Instellingen.</p>
  return <details className="text-sm"><summary className="inline-flex min-h-11 items-center gap-2 text-soft hover:text-ink"><Flag className="size-4" aria-hidden />Onjuiste informatie melden</summary>
    <form className="mt-2 max-w-lg space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => call('/api/reports', 'POST', { type, id, message }), false)) setSent(true) }}>
      <label className="block">Wat klopt er niet?<textarea className="field mt-1" rows={3} required minLength={5} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></label><button className="btn" disabled={busy}>Melding bewaren</button><Err text={error} /></form></details>
}
