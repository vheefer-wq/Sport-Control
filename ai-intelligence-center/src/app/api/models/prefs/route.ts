import { z } from 'zod'
import { route } from '@/server/api'
import { q } from '@/server/db'

export const PUT = route(z.object({ id: z.string().max(200), follow: z.enum(['volgen', 'niet_volgen']).nullable().optional(), favorite: z.boolean().optional(), later: z.boolean().optional() }), async ({ user, body: b }) => {
  await q(`insert into user_model_preferences (user_id, model_id, follow, favorite, later) select $1::uuid, id, $3, coalesce($4, false), coalesce($5, false) from ai_models where id = $2
    on conflict (user_id, model_id) do update set follow = case when $6 then $3 else user_model_preferences.follow end, favorite = coalesce($4, user_model_preferences.favorite), later = coalesce($5, user_model_preferences.later), updated_at = now()`,
  [user.id, b.id, b.follow ?? null, b.favorite ?? null, b.later ?? null, b.follow !== undefined])
})
