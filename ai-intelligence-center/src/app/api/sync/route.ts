import { after } from 'next/server'
import { z } from 'zod'
import { ApiError, route } from '@/server/api'
import { lastSync } from '@/server/queries'
import { runSync, startSync } from '@/server/sync/run'

export const maxDuration = 300
export const GET = route(z.any(), async () => ({ run: (await lastSync())[0] ?? null }))
/** Start op de achtergrond; het scherm vraagt daarna de stand op. */
export const POST = route(z.object({}), async () => {
  const id = await startSync('handmatig')
  if (!id) throw new ApiError(409, 'Er loopt al een synchronisatie')
  after(() => runSync(id).catch((e) => console.error('synchronisatie', e)))
  return { id }
}, ['sync', 6, 3600])
