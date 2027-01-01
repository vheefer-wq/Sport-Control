import 'server-only'
import { z } from 'zod'
import { currentUser, type User } from './auth'
import { ConfigError, q } from './db'

export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }

/** Vast venster per gebruiker en soort, in de database zodat het ook over meerdere servers klopt. */
export async function limit(key: string, max: number, seconds: number) {
  const [r] = await q<{ count: number }>(`insert into rate_limits (key, window_start, count) values ($1, now(), 1) on conflict (key) do update set
    count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
    window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end returning count`, [key, seconds])
  if (r!.count > max) throw new ApiError(429, 'Te veel verzoeken. Probeer het zo opnieuw.')
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export const fail = (e: unknown) => {
  if (e instanceof ApiError) return json({ error: e.message }, e.status)
  if (e instanceof z.ZodError) return json({ error: 'De invoer klopt niet' }, 400)
  if (e instanceof ConfigError) return json({ error: e.message }, 503)
  console.error('api', e)
  return json({ error: 'Er ging iets mis' }, 500)
}

/** Elke route: zelfde website, ingelogd, begrensd en gecontroleerde invoer. */
export function route<S extends z.ZodType, P = Record<string, never>>(schema: S, handler: (c: { user: User; body: z.infer<S>; params: P }) => Promise<unknown>, rate: [name: string, max: number, seconds: number] = ['api', 180, 60]) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      if (req.method !== 'GET') {
        const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
        if (!origin || new URL(origin).host !== host) throw new ApiError(403, 'Verzoek van een andere website')
      }
      const user = await currentUser()
      if (!user) throw new ApiError(401, 'Log eerst in')
      await limit(`${rate[0]}:${user.id}`, rate[1], rate[2])
      const body = req.method === 'GET' ? undefined : await req.json().catch(() => ({}))
      return json((await handler({ user, body: schema.parse(body), params: await ctx.params })) ?? { ok: true })
    } catch (e) { return fail(e) }
  }
}
