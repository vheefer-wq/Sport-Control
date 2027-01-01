import { z } from 'zod'
import { route } from '@/server/api'
import { q } from '@/server/db'

export const POST = route(z.object({ type: z.enum(['model', 'nieuws', 'platform', 'vraag']), id: z.string().max(200), message: z.string().trim().min(5).max(1000) }), async ({ user, body }) => {
  await q('insert into error_reports (user_id, subject_type, subject_id, message) values ($1,$2,$3,$4)', [user.id, body.type, body.id, body.message])
}, ['melding', 20, 3600])
export const PUT = route(z.object({ id: z.int() }), async ({ user, body }) => { await q(`update error_reports set status = 'opgelost' where id = $1 and user_id = $2`, [body.id, user.id]) })
