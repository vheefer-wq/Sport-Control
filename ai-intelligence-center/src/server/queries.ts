import 'server-only'
import { isVisible, relevance, type EventSignals, type Preferences } from '@/core/relevance'
import { q } from './db'
import type { Card } from './sync/link'

export const TIMEZONE = process.env.APP_TIMEZONE || 'Europe/Amsterdam'
export interface Settings { user_id: string; email: string | null; news_per_day: number; difficulty: 'adaptief' | 'makkelijker' | 'moeilijker'; level: number; minutes_per_day: number; focus: string[] }

export const allUsers = async () => (await q<{ user_id: string }>('select user_id from user_settings')).map((u) => u.user_id)
export const getSettings = async (user: string) => (await q<Settings>('select * from user_settings where user_id = $1', [user]))[0]!

export async function loadPreferences(user: string): Promise<Preferences> {
  const [topics, providers, sources, models, settings] = await Promise.all([
    q<{ k: string; v: boolean }>('select topic_slug k, enabled v from user_topic_preferences where user_id = $1', [user]), q<{ k: string; v: boolean }>('select provider_id k, enabled v from user_provider_preferences where user_id = $1', [user]),
    q<{ k: string; v: boolean }>('select source_id k, enabled v from user_source_preferences where user_id = $1', [user]),
    q<{ k: string; follow: 'volgen' | 'niet_volgen' | null; favorite: boolean }>('select model_id k, follow, favorite from user_model_preferences where user_id = $1', [user]), getSettings(user),
  ])
  const map = (r: { k: string; v: boolean }[]) => Object.fromEntries(r.map((x) => [x.k, x.v]))
  const own = await q<{ slug: string }>('select slug from news_topics where user_id = $1', [user])
  return { topics: map(topics), providers: map(providers), sources: map(sources), models: Object.fromEntries(models.map((m) => [m.k, { follow: m.follow, favorite: m.favorite }])), focusTopics: [...(settings?.focus ?? []), ...own.map((o) => o.slug)] }
}

export interface EventRow {
  id: string; title: string; title_nl: string | null; summary_nl: string | null; card: Card | null; content_kind: string; source_kind: string; provider_id: string | null; provider_name: string | null
  impact: 'hoog' | 'gemiddeld' | 'laag'; impact_reason: string | null; ai_relevant: boolean; follow_up_of: string | null; status: string; attempts: number; ai_model: string | null; published_at: Date | null; first_seen_at: Date; processed_at: Date | null; baseline: boolean
  articles: { id: string; url: string; title: string; excerpt: string | null; source_id: string; source: string; kind: string; primary: boolean; published: string | null; fetched: string }[]
  topics: { slug: string; name: string; scope: 'specifiek' | 'algemeen'; area: string }[]; models: { id: string; name: string }[]
}
const EVENT = `select e.*, p.name provider_name,
  (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'url', a.url, 'title', a.title, 'excerpt', a.excerpt, 'source_id', s.id, 'source', s.name, 'kind', s.kind, 'primary', a.is_primary, 'published', a.published_at, 'fetched', a.fetched_at) order by a.is_primary desc, (s.kind = 'officieel') desc), '[]') from news_articles a join news_sources s on s.id = a.source_id where a.event_id = e.id) articles,
  (select coalesce(jsonb_agg(jsonb_build_object('slug', t.slug, 'name', t.name, 'scope', t.scope, 'area', t.area) order by t.scope desc, t.name), '[]') from event_topics et join news_topics t on t.slug = et.topic_slug where et.event_id = e.id) topics,
  (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.name), '[]') from event_models em join ai_models m on m.id = em.model_id where em.event_id = e.id) models
  from news_events e left join providers p on p.id = e.provider_id`

export const toSignals = (e: EventRow): EventSignals => ({ topics: e.topics, models: e.models.map((m) => m.id), providerId: e.provider_id, sources: [...new Set(e.articles.map((a) => a.source_id))], sourceKind: e.source_kind, impact: e.impact })
export const recentEvents = (days: number, now = new Date()) =>
  q<EventRow>(`${EVENT} where coalesce(e.published_at, e.first_seen_at) > $1 and e.ai_relevant order by coalesce(e.published_at, e.first_seen_at) desc limit 600`, [new Date(now.getTime() - days * 86_400_000).toISOString()])
export const getEvent = async (id: string) => (await q<EventRow>(`${EVENT} where e.id = $1`, [id]))[0] ?? null

export type Scored = EventRow & { score: number; reasons: string[]; read: boolean }
/** Nieuws zoals deze gebruiker het wil zien, met score. Eigen onderwerpen van anderen blijven weg. */
export async function eventsFor(user: string, days: number, now = new Date()): Promise<Scored[]> {
  const [events, prefs, reads, foreign] = await Promise.all([recentEvents(days, now), loadPreferences(user), q<{ event_id: string }>('select event_id from event_reads where user_id = $1', [user]), q<{ slug: string }>('select slug from news_topics where user_id is not null and user_id <> $1', [user])])
  const read = new Set(reads.map((r) => r.event_id)), hidden = new Set(foreign.map((f) => f.slug))
  return events.map((e) => ({ ...e, topics: e.topics.filter((t) => !hidden.has(t.slug)) })).filter((e) => isVisible(toSignals(e), prefs)).map((e) => ({ ...e, ...relevance(toSignals(e), prefs), read: read.has(e.id) }))
}

export interface ModelRow {
  id: string; provider_id: string; provider_name: string; name: string; version: string | null; family: string | null; description: string | null; release_date: string | null; last_updated: string | null; knowledge_cutoff: string | null
  categories: string[]; status: string; openness: string; api_available: string; context_window: number | null; max_output: number | null; input_modalities: string[]; output_modalities: string[]; platforms: string[]
  source_name: string; source_url: string; first_seen_at: Date; last_checked_at: Date; baseline: boolean; provider_website: string | null; provider_docs: string | null
  input_usd: number | null; output_usd: number | null; cached_input_usd: number | null; price_platform: string | null; price_url: string | null; price_checked: Date | null
  capabilities: Record<string, string>; benchmarks: { name: string; category: string; score: number; unit: string | null; source: string; url: string; checked: string }[]
  follow: 'volgen' | 'niet_volgen' | null; favorite: boolean; later: boolean; is_new: boolean
}
const MODEL = `select m.*, p.name provider_name, p.website provider_website, p.api_docs provider_docs, pr.input_usd, pr.output_usd, pr.cached_input_usd, pr.platform price_platform, pr.source_url price_url, pr.checked_at price_checked,
  (select coalesce(jsonb_object_agg(c.capability, c.value), '{}') from model_capabilities c where c.model_id = m.id) capabilities,
  (select coalesce(jsonb_agg(jsonb_build_object('name', b.name, 'category', b.category, 'score', b.score, 'unit', b.unit, 'source', b.source_name, 'url', b.source_url, 'checked', b.checked_at) order by b.name), '[]') from model_benchmarks b where b.model_id = m.id) benchmarks,
  u.follow, coalesce(u.favorite, false) favorite, coalesce(u.later, false) later,
  (coalesce(not m.baseline and m.first_seen_at > now() - interval '7 days', false) or coalesce(length(m.release_date) = 10 and m.release_date >= to_char(now() - interval '7 days', 'YYYY-MM-DD'), false)) is_new
  from ai_models m join providers p on p.id = m.provider_id
  left join lateral (select * from model_pricing where model_id = m.id order by valid_from desc, id desc limit 1) pr on true
  left join user_model_preferences u on u.model_id = m.id and u.user_id = $1`
export const listModels = (user: string) => q<ModelRow>(`${MODEL} order by coalesce(m.release_date, to_char(m.first_seen_at, 'YYYY-MM-DD')) desc, m.name`, [user])
export const getModel = async (user: string, id: string) => (await q<ModelRow>(`${MODEL} where m.id = $2`, [user, id]))[0] ?? null

export const bench = (m: ModelRow, category: string) => m.benchmarks.find((b) => b.category === category && /Index|snelheid/i.test(b.name)) ?? m.benchmarks.find((b) => b.category === category) ?? null

export const lastSync = async () => (await q<{ id: string; day: string; status: string; complete: boolean; steps: { name: string; status: string; summary: string }[]; errors: string[]; trigger: string; started_at: Date; heartbeat_at: Date; finished_at: Date | null }>('select * from synchronization_logs order by id desc limit 10'))
export const lastSuccess = async () => (await q<{ finished_at: Date }>(`select finished_at from synchronization_logs where status in ('gelukt','deels') and complete order by id desc limit 1`))[0]?.finished_at ?? null
