import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/** Ververst de sessie en stuurt wie niet is ingelogd naar de inlogpagina. De echte controle zit daarnaast in elke pagina en route. */
export async function proxy(req: NextRequest) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY
  let res = NextResponse.next({ request: req })
  if (!url || !key) return res
  const client = createServerClient(url, key, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll: (list) => {
      for (const { name, value } of list) req.cookies.set(name, value)
      res = NextResponse.next({ request: req })
      for (const { name, value, options } of list) res.cookies.set(name, value, options)
    },
  } })
  const { data } = await client.auth.getUser()
  const path = req.nextUrl.pathname
  if (!data.user && !path.startsWith('/api/') && path !== '/login') return NextResponse.redirect(new URL('/login', req.url))
  return res
}
export const config = { matcher: ['/((?!_next/|icon|apple-icon|manifest.webmanifest|api/cron/).*)'] }
