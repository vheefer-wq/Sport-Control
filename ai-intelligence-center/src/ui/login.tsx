'use client'
import { useState } from 'react'
import { call, Err } from './client'
export function LoginForm() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  return <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError(null); try { await call('/api/auth', 'POST', { email: f.get('email'), password: f.get('password') }); location.href = '/' } catch (x) { setError((x as Error).message); setBusy(false) } }}>
    <label className="block text-sm">E-mailadres<input className="field mt-1" name="email" type="email" autoComplete="username" required /></label><label className="block text-sm">Wachtwoord<input className="field mt-1" name="password" type="password" autoComplete="current-password" required /></label>
    <button className="btn-main w-full" disabled={busy}>{busy ? 'Inloggen…' : 'Inloggen'}</button><Err text={error} /></form>
}
