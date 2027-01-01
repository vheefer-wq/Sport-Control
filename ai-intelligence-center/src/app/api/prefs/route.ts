import { z } from 'zod'
import { route } from '@/server/api'
import { q } from '@/server/db'

const TABLE = { topic: ['user_topic_preferences', 'topic_slug', 'news_topics', 'slug'], provider: ['user_provider_preferences', 'provider_id', 'providers', 'id'], source: ['user_source_preferences', 'source_id', 'news_sources', 'id'] } as const
/** Eén schakelaar. Raakt alleen dit ene onderwerp, deze aanbieder of deze bron. */
export const PUT = route(z.object({ kind: z.enum(['topic', 'provider', 'source']), id: z.string().max(120), enabled: z.boolean() }), async ({ user, body }) => {
  const [table, column, parent, key] = TABLE[body.kind]
  await q(`insert into ${table} (user_id, ${column}, enabled) select $1::uuid, ${key}, $3::boolean from ${parent} where ${key} = $2 on conflict (user_id, ${column}) do update set enabled = excluded.enabled`, [user.id, body.id, body.enabled])
})
