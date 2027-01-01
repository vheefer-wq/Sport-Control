'use client'
import { useState } from 'react'
import { LEVELS } from '@/core/learning'
import { call, Err, useAction } from './client'
interface S { news_per_day: number; difficulty: string; level: number; minutes_per_day: number; focus: string[] }
export function SettingsForm({ settings, topics }: { settings: S; topics: { slug: string; name: string }[] }) {
  const [s, setS] = useState(settings), [saved, setSaved] = useState(false), { run, busy, error } = useAction(), set = (x: Partial<S>) => { setS({ ...s, ...x }); setSaved(false) }
  return <form className="panel space-y-4 text-sm" onSubmit={async (e) => { e.preventDefault(); if (await run(() => call('/api/settings', 'PUT', s))) setSaved(true) }}>
    <label className="block">Berichten in de dagelijkse briefing<select className="field mt-1" value={s.news_per_day} onChange={(e) => set({ news_per_day: Number(e.target.value) })}>{[5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}</select></label>
    <label className="block">Mijn startniveau<select className="field mt-1" value={s.level} onChange={(e) => set({ level: Number(e.target.value) })}>{LEVELS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select><span className="text-xs text-soft">Geldt voor onderwerpen waar je nog niet mee begonnen bent.</span></label>
    <label className="block">Moeilijkheid van de vragen<select className="field mt-1" value={s.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="adaptief">Past zich aan mij aan</option><option value="makkelijker">Iets makkelijker</option><option value="moeilijker">Iets moeilijker</option></select></label>
    <label className="block">Leertijd per dag (minuten)<input type="number" className="field mt-1" min={5} max={120} value={s.minutes_per_day} onChange={(e) => set({ minutes_per_day: Number(e.target.value) })} /></label>
    <fieldset><legend>Focusgebieden</legend><p className="mb-1 text-xs text-soft">Deze tellen zwaarder in de briefing en bij AI Opportunities.</p><div className="grid sm:grid-cols-2">{topics.map((t) => <label key={t.slug} className="flex min-h-10 items-center gap-2"><input type="checkbox" className="size-5 shrink-0 accent-[var(--accent)]" checked={s.focus.includes(t.slug)} onChange={() => set({ focus: s.focus.includes(t.slug) ? s.focus.filter((f) => f !== t.slug) : [...s.focus, t.slug] })} />{t.name}</label>)}</div></fieldset>
    <button className="btn-main" disabled={busy}>Bewaren</button>{saved && <span role="status" className="ml-3 text-good">Bewaard</span>}<Err text={error} /></form>
}
export function TopicForm() {
  const [name, setName] = useState(''), [words, setWords] = useState(''), [msg, setMsg] = useState(''), { run, busy, error } = useAction()
  return <form className="space-y-3 text-sm" onSubmit={async (e) => { e.preventDefault(); setMsg(''); const r = await run(() => call<{ found: number; sources: number }>('/api/topics', 'POST', { name, keywords: words.split(',').map((w) => w.trim()).filter((w) => w.length > 1) })); if (r) { setName(''); setWords(''); setMsg(`Toegevoegd. ${r.found} bestaande berichten gevonden en ${r.sources} zoekbronnen ingesteld voor de volgende synchronisatie.`) } }}>
    <label className="block">Nieuw onderwerp<input className="field mt-1" required minLength={3} maxLength={80} placeholder="Bijvoorbeeld: AI voor cybersecurity" value={name} onChange={(e) => setName(e.target.value)} /></label><label className="block">Zoektermen, met komma’s (mag leeg)<input className="field mt-1" placeholder="cybersecurity, threat detection" value={words} onChange={(e) => setWords(e.target.value)} /><span className="text-xs text-soft">Nieuws is vooral Engels, dus Engelse termen vinden het meest.</span></label><button className="btn-main" disabled={busy}>{busy ? 'Zoeken…' : 'Onderwerp toevoegen'}</button><p role="status" className="text-soft">{msg}</p><Err text={error} /></form>
}
export function SourceForm() {
  const [url, setUrl] = useState(''), [msg, setMsg] = useState(''), { run, busy, error } = useAction()
  return <form className="space-y-3 text-sm" onSubmit={async (e) => { e.preventDefault(); setMsg(''); const r = await run(() => call<{ type: string; found: number }>('/api/sources', 'POST', { url })); if (r) { setUrl(''); setMsg(`Toegevoegd als ${r.type === 'rss' ? 'feed' : 'webpagina'}. ${r.found} berichten gevonden, ze komen binnen bij de volgende synchronisatie.`) } }}><label className="block">Adres van een RSS-feed of nieuwspagina<input type="url" className="field mt-1" required placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></label><button className="btn" disabled={busy}>{busy ? 'Controleren…' : 'Controleer en voeg toe'}</button><p role="status" className="text-soft">{msg}</p><Err text={error} /></form>
}
export function RemoveButton({ path, body, label }: { path: string; body: object; label: string }) {
  const [sure, setSure] = useState(false), { run, busy, error } = useAction()
  return <span><button type="button" disabled={busy} className={`min-h-11 text-xs underline underline-offset-4 ${sure ? 'text-bad' : 'text-soft'}`} onBlur={() => setSure(false)} onClick={() => sure ? run(() => call(path, 'DELETE', body)) : setSure(true)}>{sure ? 'Tik nogmaals om te bevestigen' : label}</button><Err text={error} /></span>
}
export function ResolveButton({ id }: { id: number }) { const { run, busy } = useAction(); return <button type="button" className="btn" disabled={busy} onClick={() => run(() => call('/api/reports', 'PUT', { id }))}>Markeer als opgelost</button> }
