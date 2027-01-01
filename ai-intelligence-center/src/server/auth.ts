import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { DEFAULT_FOCUS } from '@/seed/base'
import { ConfigError, q } from './db'

export interface User { id: string; email: string | null; local: boolean }
const LOCAL: User = { id: '00000000-0000-0000-0000-000000000001', email: null, local: true }

export const authConfig = () => {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY
  return url && key ? { url, key } : null
}
/** Zonder Supabase werkt de app alleen lokaal tijdens ontwikkelen, nooit online. */
export const isLocal = () => !authConfig() && process.env.NODE_ENV !== 'production'
export const allowed = (email: string | null | undefined) => {
  const list = (process.env.ALLOWED_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean)
  return !!email && list.includes(email.toLowerCase())
}

export async function authClient() {
  const c = authConfig()
  if (!c) throw new ConfigError('SUPABASE_URL en SUPABASE_ANON_KEY ontbreken')
  const jar = await cookies()
  return createServerClient(c.url, c.key, { cookies: {
    getAll: () => jar.getAll(),
    setAll: (list) => { try { for (const { name, value, options } of list) jar.set(name, value, options) } catch { /* vanuit een pagina mag dat niet; proxy.ts ververst de sessie */ } },
  } })
}

const ready = new Set<string>()
export const currentUser = cache(async (): Promise<User | null> => {
  let user: User
  if (isLocal()) user = LOCAL
  else {
    const { data } = await (await authClient()).auth.getUser()
    if (!data.user || !allowed(data.user.email)) return null
    user = { id: data.user.id, email: data.user.email ?? null, local: false }
  }
  if (!ready.has(user.id)) {
    await q('insert into user_settings (user_id, email, focus) values ($1, $2, $3) on conflict (user_id) do nothing', [user.id, user.email, DEFAULT_FOCUS])
    ready.add(user.id)
  }
  return user
})
export async function requireUser(): Promise<User> {
  const u = await currentUser()
  if (!u) redirect('/login')
  return u
}
/** Wat er online nog ontbreekt. Alleen namen, nooit waarden. */
export const missingConfig = () => isLocal() ? [] : ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'ALLOWED_EMAILS', 'CRON_SECRET'].filter((k) => !process.env[k])
