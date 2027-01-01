import { z } from 'zod'
import { route } from '@/server/api'
import { q } from '@/server/db'

const schema = z.object({ news_per_day: z.int().min(5).max(10), difficulty: z.enum(['adaptief', 'makkelijker', 'moeilijker']), level: z.int().min(1).max(5), minutes_per_day: z.int().min(5).max(120), focus: z.array(z.string()).max(40) }).partial()
export const PUT = route(schema, async ({ user, body: b }) => {
  await q(`update user_settings set news_per_day = coalesce($2, news_per_day), difficulty = coalesce($3, difficulty), level = coalesce($4, level), minutes_per_day = coalesce($5, minutes_per_day), focus = coalesce($6, focus) where user_id = $1`,
    [user.id, b.news_per_day ?? null, b.difficulty ?? null, b.level ?? null, b.minutes_per_day ?? null, b.focus ?? null])
})
