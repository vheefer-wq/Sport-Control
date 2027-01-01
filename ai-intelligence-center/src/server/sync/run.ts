import 'server-only'
import { localDay } from '@/core/time'
import { aiConfig, getAi, type Ai } from '../ai'
import { q } from '../db'
import { errorText, fetchText, type Fetcher } from '../fetch'
import { TIMEZONE } from '../queries'
import { syncCatalog } from './catalog'
import { buildBriefings, buildExtras, buildQuestions } from './daily'
import { clusterArticles, explainBest, linkEvents } from './link'
import { enrich, syncNews } from './news'

interface Result { summary: string; errors?: string[]; unfinished?: boolean; skipped?: boolean }
export interface Deps { get?: Fetcher; ai?: Ai | null; now?: Date; budgetMs?: number }

/** Reserveert een run. Null als er al een bezig is. Een run zonder teken van leven telt na zes minuten als afgebroken. */
export async function startSync(trigger: 'planning' | 'handmatig', now = new Date()): Promise<string | null> {
  await q(`update synchronization_logs set status = 'mislukt', finished_at = now(), errors = errors || '["Afgebroken voordat de synchronisatie klaar was"]'::jsonb where status = 'bezig' and heartbeat_at < now() - interval '6 minutes'`)
  const r = await q<{ id: string }>(`insert into synchronization_logs (day, trigger, status) values ($1, $2, 'bezig') on conflict do nothing returning id::text`, [localDay(now, TIMEZONE), trigger])
  return r[0]?.id ?? null
}

/** Alle stappen zijn herhaalbaar. Is de tijd op, dan maakt de volgende geplande poging het af. */
export async function runSync(id: string, deps: Deps = {}) {
  const now = deps.now ?? new Date(), get = deps.get ?? fetchText, ai = deps.ai !== undefined ? deps.ai : getAi()
  const begin = Date.now(), budget = deps.budgetMs ?? 270_000, left = (reserve: number) => () => budget - reserve - (Date.now() - begin)
  const day = localDay(now, TIMEZONE), steps: { name: string; status: string; summary: string }[] = [], errors: string[] = []
  let complete = true, worked = 0
  const save = () => q('update synchronization_logs set steps = $2::jsonb, errors = $3::jsonb, heartbeat_at = now() where id = $1', [id, JSON.stringify(steps), JSON.stringify(errors)])
  const step = async (name: string, fn: () => Promise<Result>) => {
    const s = { name, status: 'bezig', summary: '' }
    steps.push(s); await save()
    try {
      const r = await fn()
      errors.push(...(r.errors ?? [])); if (r.unfinished) complete = false
      s.summary = r.summary; s.status = r.skipped ? 'overgeslagen' : r.unfinished || r.errors?.length ? 'deels' : 'gelukt'; if (!r.skipped) worked++
    } catch (e) { s.status = 'mislukt'; s.summary = errorText(e); errors.push(`${name}: ${errorText(e)}`); complete = false; console.error('synchronisatie', name, e) }
    await save()
  }
  const config = aiConfig(), noAi = async (): Promise<Result> => ({ skipped: true, summary: config.ok ? 'AI staat uit' : `Nog instellen: ${config.missing.join(' en ')}` })
  await step('Modellen controleren', () => syncCatalog(get, now))
  await step('Nieuwsbronnen lezen', () => syncNews(get, now, left(150_000)))
  await step('Artikelen ophalen', () => enrich(get, left(130_000)))
  await step('Dubbele berichten samenvoegen', clusterArticles)
  await step('Koppelen aan onderwerpen en modellen', () => linkEvents())
  await step('Nederlandse uitleg maken', () => ai ? explainBest(ai, get, now, left(70_000)) : noAi())
  await step('Kansen en vooruitblik', async () => !ai ? noAi() : left(50_000)() < 0 ? { summary: 'Geen tijd meer', unfinished: true } : buildExtras(ai, day))
  await step('Briefing klaarzetten', () => buildBriefings(day, now))
  await step('Kennisvragen maken', () => buildQuestions(left(20_000)() > 0 ? ai : null, day))
  const status = steps.every((s) => s.status === 'mislukt') || !worked ? 'mislukt' : errors.length || !complete ? 'deels' : 'gelukt'
  await q('update synchronization_logs set status = $2, complete = $3, finished_at = now(), heartbeat_at = now() where id = $1', [id, status, complete])
  return { status, complete, steps, errors }
}
export const completedToday = async (now: Date) => (await q(`select 1 from synchronization_logs where day = $1 and trigger = 'planning' and complete and status in ('gelukt','deels') limit 1`, [localDay(now, TIMEZONE)])).length > 0
