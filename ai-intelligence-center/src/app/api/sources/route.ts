import { z } from 'zod'
import { hash } from '@/core/learning'
import { ApiError, route } from '@/server/api'
import { q } from '@/server/db'
import { assertPublic, errorText, fetchText } from '@/server/fetch'
import { readSource, type Source } from '@/server/sync/news'

export const maxDuration = 60
/** Eigen website of feed. Wordt pas bewaard als er echt berichten uit te lezen zijn. */
export const POST = route(z.object({ url: z.url().max(500), name: z.string().trim().max(80).optional() }), async ({ user, body }) => {
  const url = new URL(body.url)
  await assertPublic(url).catch((e) => { throw new ApiError(400, errorText(e)) })
  if ((await q('select 1 from news_sources where url = $1 and active', [url.href])).length) throw new ApiError(409, 'Deze bron staat er al bij')
  if ((await q('select 1 from news_sources where added_by = $1 and active', [user.id])).length >= 80) throw new ApiError(400, 'Je hebt het maximum aantal eigen bronnen bereikt')
  const base: Source = { id: `eigen-${hash(url.href).toString(36)}`, name: body.name || url.host, type: 'rss', url: url.href, kind: 'onafhankelijk', provider_id: null, config: { prefix: url.pathname.replace(/\/?$/, '/') }, baseline_done: false }
  const errors: string[] = []
  for (const type of ['rss', 'html'] as const) {
    try {
      const items = await readSource({ ...base, type }, fetchText, new Date())
      if (!items.length) throw new Error('geen berichten gevonden')
      await q(`insert into news_sources (id, name, type, url, homepage, kind, config, added_by) values ($1,$2,$3,$4,$5,'onafhankelijk',$6::jsonb,$7) on conflict (id) do update set active = true, name = excluded.name, type = excluded.type`, [base.id, base.name, type, url.href, url.origin, JSON.stringify(type === 'html' ? base.config : {}), user.id])
      return { id: base.id, type, found: items.length }
    } catch (e) { errors.push(errorText(e)) }
  }
  throw new ApiError(422, `Hier zijn geen berichten uit te lezen: ${errors.at(-1)}`)
}, ['bron', 20, 3600])

export const DELETE = route(z.object({ id: z.string() }), async ({ user, body }) => {
  if (!(await q('update news_sources set active = false where id = $1 and added_by = $2 returning id', [body.id, user.id])).length) throw new ApiError(404, 'Dit is geen eigen bron')
})
