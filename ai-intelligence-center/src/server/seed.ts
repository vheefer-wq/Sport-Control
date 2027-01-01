import 'server-only'
import { createHash } from 'node:crypto'
import { PLATFORMS, PROVIDERS, SOURCES, TOPICS } from '@/seed/base'
import { ASSIGNMENTS, LEARNING_TOPICS, QUESTIONS } from '@/seed/learning'
import { OPPORTUNITIES } from '@/seed/opportunities'
import type { Query } from './db'

/** Vaste inhoud bijwerken. Draait alleen als er iets in veranderd is, en raakt eigen instellingen nooit. */
export async function seed(q: Query) {
  const data = JSON.stringify([PROVIDERS, TOPICS, SOURCES, PLATFORMS, LEARNING_TOPICS, QUESTIONS, ASSIGNMENTS, OPPORTUNITIES])
  const version = createHash('sha256').update(data).digest('hex')
  if ((await q<{ value: string }>(`select value from app_meta where key = 'seed'`))[0]?.value === version) return
  const rows = (v: unknown) => [JSON.stringify(v)]
  await q(`insert into providers (id, name, website, api_docs, is_seed) select id, name, website, docs, true from jsonb_to_recordset($1::jsonb) as x(id text, name text, website text, docs text)
    on conflict (id) do update set name = excluded.name, website = excluded.website, api_docs = excluded.api_docs, is_seed = true`, rows(PROVIDERS))
  await q(`insert into news_topics (slug, name, description, keywords, scope, area) select slug, name, description, array(select jsonb_array_elements_text(keywords)), scope, area
    from jsonb_to_recordset($1::jsonb) as x(slug text, name text, description text, keywords jsonb, scope text, area text)
    on conflict (slug) do update set name = excluded.name, description = excluded.description, keywords = excluded.keywords, scope = excluded.scope, area = excluded.area`, rows(TOPICS))
  await q(`insert into news_sources (id, name, type, url, homepage, kind, provider_id, config) select id, name, type, url, homepage, kind, provider, coalesce(config, '{}')
    from jsonb_to_recordset($1::jsonb) as x(id text, name text, type text, url text, homepage text, kind text, provider text, config jsonb)
    on conflict (id) do update set name = excluded.name, type = excluded.type, url = excluded.url, homepage = excluded.homepage, kind = excluded.kind, provider_id = excluded.provider_id, config = excluded.config`, rows(SOURCES))
  await q(`insert into platform_features (platform, feature, status, note, source_url, checked_at) select platform, feature, status, note, url, checked
    from jsonb_to_recordset($1::jsonb) as x(platform text, feature text, status text, note text, url text, checked text)
    on conflict (platform, feature) do update set status = excluded.status, note = excluded.note, source_url = excluded.source_url, checked_at = excluded.checked_at`, rows(PLATFORMS))
  await q(`insert into learning_topics (slug, name, position, lesson) select slug, name, position, lesson from jsonb_to_recordset($1::jsonb) as x(slug text, name text, position int, lesson jsonb)
    on conflict (slug) do update set name = excluded.name, position = excluded.position, lesson = excluded.lesson`, rows(LEARNING_TOPICS.map((t, position) => ({ ...t, position }))))
  await q(`insert into quiz_questions (id, topic_slug, level, type, question, options, correct_index, model_answer, explanation, extra, example, source_title, source_url, origin)
    select id, topic, level, type, question, options, correct, model, explanation, extra, example, source->>'title', source->>'url', 'basis'
    from jsonb_to_recordset($1::jsonb) as x(id text, topic text, level int, type text, question text, options jsonb, correct int, model text, explanation text, extra text, example text, source jsonb)
    on conflict (id) do update set topic_slug = excluded.topic_slug, level = excluded.level, type = excluded.type, question = excluded.question, options = excluded.options, correct_index = excluded.correct_index,
      model_answer = excluded.model_answer, explanation = excluded.explanation, extra = excluded.extra, example = excluded.example, source_title = excluded.source_title, source_url = excluded.source_url`, rows(QUESTIONS))
  await q(`insert into practical_assignments (id, title, level, challenge, brief, questions, rubric, approach, source_title, source_url, position)
    select id, title, level, challenge, brief, questions, rubric, approach, source->>'title', source->>'url', position
    from jsonb_to_recordset($1::jsonb) as x(id text, title text, level int, challenge boolean, brief text, questions jsonb, rubric jsonb, approach text, source jsonb, position int)
    on conflict (id) do update set title = excluded.title, level = excluded.level, challenge = excluded.challenge, brief = excluded.brief, questions = excluded.questions, rubric = excluded.rubric, approach = excluded.approach, position = excluded.position`, rows(ASSIGNMENTS.map((a, position) => ({ ...a, position }))))
  await q(`insert into opportunities (id, title, content, focus, difficulty, origin, source_title, source_url, position)
    select id, title, content || jsonb_build_object('tasks', tasks), array(select jsonb_array_elements_text(focus)), difficulty, 'basis', source->>'title', source->>'url', position
    from jsonb_to_recordset($1::jsonb) as x(id text, title text, content jsonb, tasks jsonb, focus jsonb, difficulty text, source jsonb, position int)
    on conflict (id) do update set title = excluded.title, content = excluded.content, focus = excluded.focus, difficulty = excluded.difficulty, position = excluded.position`, rows(OPPORTUNITIES.map((o, position) => ({ ...o, position }))))
  await q(`insert into app_meta (key, value) values ('seed', $1) on conflict (key) do update set value = excluded.value`, [version])
}
