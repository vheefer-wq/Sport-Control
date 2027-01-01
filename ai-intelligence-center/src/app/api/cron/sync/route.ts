import { createHash, timingSafeEqual } from 'node:crypto'
import { shouldRunScheduled } from '@/core/time'
import { fail } from '@/server/api'
import { TIMEZONE } from '@/server/queries'
import { completedToday, runSync, startSync } from '@/server/sync/run'

export const dynamic = 'force-dynamic'
export const maxDuration = 300
const digest = (s: string) => createHash('sha256').update(s).digest()

/** Aangeroepen door de planner (Vercel Cron of Supabase pg_cron). Meerdere pogingen per ochtend, hooguit één volledige run per dag. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 16) return Response.json({ error: 'CRON_SECRET ontbreekt of is te kort' }, { status: 503 })
  if (!timingSafeEqual(digest(req.headers.get('authorization') ?? ''), digest(`Bearer ${secret}`))) return Response.json({ error: 'Geen toegang' }, { status: 401 })
  try {
    const now = new Date()
    if (!shouldRunScheduled(now, TIMEZONE, Number(process.env.SYNC_HOUR || 6), await completedToday(now))) return Response.json({ ok: true, skipped: 'Nog te vroeg of vandaag al gedaan' })
    const id = await startSync('planning', now)
    if (!id) return Response.json({ ok: true, skipped: 'Er loopt al een synchronisatie' })
    const r = await runSync(id)
    return Response.json({ ok: r.status !== 'mislukt', status: r.status, steps: r.steps }, { status: r.status === 'mislukt' ? 500 : 200 })
  } catch (e) { return fail(e) }
}
