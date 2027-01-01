-- AI Intelligence Center, basisschema.
-- Alle toegang loopt via de server (DATABASE_URL). RLS staat overal aan zonder regels, dus de publieke
-- Supabase-sleutel kan niets lezen of schrijven.

create table app_meta (key text primary key, value text not null);

create table providers (
  id text primary key, name text not null, website text, api_docs text,
  is_seed boolean not null default false, created_at timestamptz not null default now()
);

create table ai_models (
  id text primary key,
  provider_id text not null references providers(id),
  name text not null, version text, family text, description text,
  release_date text, last_updated text, knowledge_cutoff text,
  categories text[] not null default '{}',
  status text not null default 'onbekend' check (status in ('actief','verouderd','uitgefaseerd','onbekend')),
  openness text not null default 'onbekend' check (openness in ('open','gesloten','onbekend')),
  api_available text not null default 'onbekend' check (api_available in ('ja','nee','onbekend')),
  context_window double precision, max_output double precision,
  input_modalities text[] not null default '{}', output_modalities text[] not null default '{}',
  platforms text[] not null default '{}', aliases text[] not null default '{}',
  website text, api_docs text,
  source_name text not null, source_url text not null,
  baseline boolean not null default false,
  first_seen_at timestamptz not null default now(), last_checked_at timestamptz not null default now()
);
create index on ai_models (provider_id);
create index on ai_models (first_seen_at);

create table model_capabilities (
  model_id text not null references ai_models(id) on delete cascade,
  capability text not null,
  value text not null check (value in ('ondersteund','niet_ondersteund','onbekend')),
  source_url text, checked_at timestamptz not null default now(),
  primary key (model_id, capability)
);

create table model_benchmarks (
  id bigint generated always as identity primary key,
  model_id text not null references ai_models(id) on delete cascade,
  name text not null, category text not null, score double precision not null, unit text,
  source_name text not null, source_url text not null, checked_at timestamptz not null default now(),
  unique (model_id, name, source_name)
);

-- Historie: een nieuwe rij bij elke prijswijziging, de nieuwste geldt.
create table model_pricing (
  id bigint generated always as identity primary key,
  model_id text not null references ai_models(id) on delete cascade,
  input_usd double precision, output_usd double precision, cached_input_usd double precision,
  platform text not null, source_url text not null,
  valid_from timestamptz not null default now(), checked_at timestamptz not null default now()
);
create index on model_pricing (model_id, valid_from desc);

create table model_changes (
  id bigint generated always as identity primary key,
  model_id text not null references ai_models(id) on delete cascade,
  field text not null, old_value text, new_value text, source_url text,
  changed_at timestamptz not null default now()
);
create index on model_changes (changed_at desc);

create table news_sources (
  id text primary key, name text not null,
  type text not null check (type in ('rss','html','changelog','hn','brave')),
  url text not null, homepage text,
  kind text not null check (kind in ('officieel','onafhankelijk','gemeenschap')),
  provider_id text references providers(id),
  config jsonb not null default '{}',
  active boolean not null default true, added_by uuid,
  baseline_done boolean not null default false,
  last_attempt_at timestamptz, last_success_at timestamptz, last_error text,
  created_at timestamptz not null default now()
);

create table news_events (
  id uuid primary key default gen_random_uuid(),
  title text not null, title_nl text, summary_nl text, card jsonb,
  content_kind text not null default 'onbekend' check (content_kind in ('feit','mening','voorspelling','gerucht','onderzoek','onbekend')),
  source_kind text not null, provider_id text references providers(id),
  impact text not null default 'laag' check (impact in ('hoog','gemiddeld','laag')),
  impact_reason text, ai_relevant boolean not null default true,
  follow_up_of uuid references news_events(id) on delete set null,
  status text not null default 'nieuw' check (status in ('nieuw','verwerkt','fout')),
  attempts int not null default 0, ai_model text, processed_at timestamptz,
  published_at timestamptz, first_seen_at timestamptz not null default now(),
  baseline boolean not null default false
);
create index on news_events (published_at desc nulls last);
create index on news_events (status);

create table news_articles (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references news_sources(id) on delete cascade,
  event_id uuid references news_events(id) on delete set null,
  url text not null unique, title text not null, excerpt text, content text,
  is_primary boolean not null default false,
  published_at timestamptz, fetched_at timestamptz not null default now(),
  baseline boolean not null default false
);
create index on news_articles (event_id);

create table news_topics (
  slug text primary key, name text not null, description text,
  keywords text[] not null default '{}',
  scope text not null check (scope in ('specifiek','algemeen')),
  area text not null default 'algemeen',
  user_id uuid, created_at timestamptz not null default now()
);
create table event_topics (
  event_id uuid not null references news_events(id) on delete cascade,
  topic_slug text not null references news_topics(slug) on delete cascade,
  primary key (event_id, topic_slug)
);
create index on event_topics (topic_slug);
create table event_models (
  event_id uuid not null references news_events(id) on delete cascade,
  model_id text not null references ai_models(id) on delete cascade,
  primary key (event_id, model_id)
);
create index on event_models (model_id);

create table user_settings (
  user_id uuid primary key, email text,
  news_per_day int not null default 8 check (news_per_day between 5 and 10),
  difficulty text not null default 'adaptief' check (difficulty in ('adaptief','makkelijker','moeilijker')),
  level int not null default 1 check (level between 1 and 5),
  minutes_per_day int not null default 15 check (minutes_per_day between 5 and 120),
  focus text[] not null default '{}',
  created_at timestamptz not null default now()
);
create table user_model_preferences (
  user_id uuid not null, model_id text not null references ai_models(id) on delete cascade,
  follow text check (follow in ('volgen','niet_volgen')),
  favorite boolean not null default false, later boolean not null default false,
  updated_at timestamptz not null default now(), primary key (user_id, model_id)
);
create table user_provider_preferences (
  user_id uuid not null, provider_id text not null references providers(id) on delete cascade,
  enabled boolean not null, primary key (user_id, provider_id)
);
create table user_topic_preferences (
  user_id uuid not null, topic_slug text not null references news_topics(slug) on delete cascade,
  enabled boolean not null, primary key (user_id, topic_slug)
);
create table user_source_preferences (
  user_id uuid not null, source_id text not null references news_sources(id) on delete cascade,
  enabled boolean not null, primary key (user_id, source_id)
);
create table event_reads (
  user_id uuid not null, event_id uuid not null references news_events(id) on delete cascade,
  read_at timestamptz not null default now(), primary key (user_id, event_id)
);

create table learning_topics (
  slug text primary key, name text not null, position int not null, lesson jsonb not null
);
create table quiz_questions (
  id text primary key, topic_slug text not null references learning_topics(slug),
  level int not null check (level between 1 and 5),
  type text not null check (type in ('meerkeuze','waar_onwaar','open','situatie','modelvergelijking')),
  question text not null, options jsonb, correct_index int, model_answer text,
  explanation text not null, extra text, example text,
  source_title text not null, source_url text not null,
  event_id uuid references news_events(id) on delete set null,
  origin text not null check (origin in ('basis','ai','catalogus')),
  active boolean not null default true, created_at timestamptz not null default now()
);
create table daily_quizzes (
  user_id uuid not null, day text not null, question_ids text[] not null, primary key (user_id, day)
);
create table quiz_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null, question_id text not null references quiz_questions(id),
  day text not null, answer text not null, score double precision not null, correct boolean not null,
  feedback jsonb, answered_at timestamptz not null default now(),
  unique (user_id, question_id, day)
);
create table learning_progress (
  user_id uuid not null, topic_slug text not null references learning_topics(slug),
  score double precision not null default 0, level int not null default 1,
  streak int not null default 0, answered int not null default 0, correct int not null default 0,
  updated_at timestamptz not null default now(), primary key (user_id, topic_slug)
);
create table review_schedule (
  user_id uuid not null, question_id text not null references quiz_questions(id),
  box int not null, due_day text not null, primary key (user_id, question_id)
);
create table practical_assignments (
  id text primary key, title text not null, level int not null, challenge boolean not null default false,
  brief text not null, questions jsonb not null, rubric jsonb not null, approach text not null,
  source_title text, source_url text, position int not null default 0
);
create table assignment_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null, assignment_id text not null references practical_assignments(id),
  answer text not null, score double precision, graded_by text not null, feedback jsonb,
  created_at timestamptz not null default now()
);
create table opportunities (
  id text primary key, title text not null, content jsonb not null, focus text[] not null default '{}',
  difficulty text not null check (difficulty in ('laag','gemiddeld','hoog')),
  origin text not null check (origin in ('basis','ai')),
  event_id uuid references news_events(id) on delete set null,
  source_title text, source_url text, position int not null default 0, created_at timestamptz not null default now()
);

create table daily_briefings (
  user_id uuid not null, day text not null, event_ids uuid[] not null,
  opportunity_id text references opportunities(id) on delete set null,
  lesson_slug text references learning_topics(slug),
  created_at timestamptz not null default now(), primary key (user_id, day)
);
create table radar_forecasts (day text primary key, content jsonb not null, ai_model text not null, created_at timestamptz not null default now());
create table platform_features (
  platform text not null, feature text not null,
  status text not null check (status in ('ondersteund','niet_ondersteund','onbekend')),
  note text, source_url text, checked_at text not null, primary key (platform, feature)
);
create table error_reports (
  id bigint generated always as identity primary key, user_id uuid not null,
  subject_type text not null check (subject_type in ('model','nieuws','platform','vraag')),
  subject_id text not null, message text not null,
  status text not null default 'open' check (status in ('open','opgelost')), created_at timestamptz not null default now()
);
create table synchronization_logs (
  id bigint generated always as identity primary key,
  day text not null, trigger text not null check (trigger in ('planning','handmatig')),
  status text not null check (status in ('bezig','gelukt','deels','mislukt')),
  complete boolean not null default false,
  steps jsonb not null default '[]', errors jsonb not null default '[]',
  started_at timestamptz not null default now(), heartbeat_at timestamptz not null default now(), finished_at timestamptz
);
-- Nooit twee synchronisaties tegelijk.
create unique index one_running_sync on synchronization_logs ((status)) where status = 'bezig';
create table rate_limits (key text primary key, window_start timestamptz not null, count int not null);

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t.tablename);
  end loop;
end $$;
