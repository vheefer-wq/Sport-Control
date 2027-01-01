import { z } from 'zod'
import { getAi } from '@/server/ai'
import { ApiError, route } from '@/server/api'
import { q } from '@/server/db'
import { errorText, fetchText } from '@/server/fetch'
import { explainEvent } from '@/server/sync/link'

export const maxDuration = 120
type P = { id: string }
const uuid = (s: string) => z.uuid().parse(s)
/** Gelezen of ongelezen. */
export const PUT = route<z.ZodObject<{ read: z.ZodBoolean }>, P>(z.object({ read: z.boolean() }), async ({ user, body, params }) => {
  if (body.read) await q('insert into event_reads (user_id, event_id) select $1::uuid, id from news_events where id = $2 on conflict do nothing', [user.id, uuid(params.id)])
  else await q('delete from event_reads where user_id = $1 and event_id = $2', [user.id, uuid(params.id)])
})
/** Nederlandse uitleg op verzoek. */
export const POST = route<z.ZodType, P>(z.object({}), async ({ params }) => {
  const ai = getAi()
  if (!ai) throw new ApiError(503, 'Stel eerst AI_API_KEY in')
  try { await explainEvent(uuid(params.id), ai, fetchText) } catch (e) { throw new ApiError(502, `Uitleg maken lukte niet: ${errorText(e)}`) }
}, ['uitleg', 30, 3600])
