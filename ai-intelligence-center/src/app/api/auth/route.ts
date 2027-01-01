import { z } from 'zod'
import { ApiError, fail, limit } from '@/server/api'
import { allowed, authClient } from '@/server/auth'

const sameSite = (req: Request) => {
  const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!origin || new URL(origin).host !== host) throw new ApiError(403, 'Verzoek van een andere website')
}
/** Inloggen. Bij elke fout dezelfde melding, zodat niet te zien is of een adres bestaat. */
export async function POST(req: Request) {
  try {
    sameSite(req)
    const body = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).parse(await req.json())
    const ip = (req.headers.get('x-forwarded-for') ?? 'onbekend').split(',')[0]!.trim()
    await limit(`login:${ip}`, 10, 900)
    await limit(`login:${body.email.toLowerCase()}`, 10, 900)
    if (!allowed(body.email)) throw new ApiError(401, 'E-mailadres of wachtwoord klopt niet')
    const { error } = await (await authClient()).auth.signInWithPassword(body)
    if (error) throw new ApiError(error.status && error.status < 500 ? 401 : 502, error.status && error.status < 500 ? 'E-mailadres of wachtwoord klopt niet' : 'Inloggen is nu niet bereikbaar')
    return Response.json({ ok: true })
  } catch (e) { return fail(e) }
}
export async function DELETE(req: Request) {
  try { sameSite(req); await (await authClient()).auth.signOut({ scope: 'local' }); return Response.json({ ok: true }) } catch (e) { return fail(e) }
}
