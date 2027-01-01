import 'server-only'
import { HF_TASKS, mergeCatalog, parseArtificialAnalysis, parseHuggingFace, parseModelsDev, parseOpenRouter, type CatalogModel } from '@/core/catalog'
import { getDb, type Query } from '../db'
import { errorText, type Fetcher } from '../fetch'

interface Existing { id: string; status: string; context_window: number | null; openness: string; input_usd: number | null; output_usd: number | null; cached_input_usd: number | null; platform: string | null }
const json = JSON.stringify
const now = 'now()'

export async function syncCatalog(get: Fetcher, at: Date): Promise<{ summary: string; errors: string[]; added: number }> {
  const errors: string[] = []
  const load = async (name: string, url: string, parse: (j: unknown) => CatalogModel[], headers?: Record<string, string>) => {
    try { return parse(JSON.parse(await get(url, { headers, accept: 'application/json' }))) } catch (e) { errors.push(`${name}: ${errorText(e)}`); return [] }
  }
  const [dev, router, ...hf] = await Promise.all([
    load('models.dev', 'https://models.dev/api.json', parseModelsDev),
    load('OpenRouter', 'https://openrouter.ai/api/v1/models?output_modalities=all', (j) => parseOpenRouter(j, at)),
    ...Object.keys(HF_TASKS).map((t) => load(`Hugging Face (${t})`, `https://huggingface.co/api/models?pipeline_tag=${t}&sort=trendingScore&direction=-1&limit=25`, (j) => parseHuggingFace(j, t))),
  ])
  // Volgorde is voorrang: models.dev kent de prijs bij de aanbieder zelf, OpenRouter vult aan.
  const models = mergeCatalog([dev!, router!, ...hf])
  if (!models.length) return { summary: 'Geen enkele catalogus bereikbaar, bestaande gegevens blijven staan', errors, added: 0 }
  const { added, changed } = await (await getDb()).tx((q) => saveModels(q, models))
  const key = process.env.ARTIFICIAL_ANALYSIS_API_KEY
  let scores = 0
  if (key) {
    try {
      const db = await getDb(), known = await db.query<{ id: string; aliases: string[] }>('select id, aliases from ai_models')
      const list = parseArtificialAnalysis(JSON.parse(await get('https://artificialanalysis.ai/api/v2/data/llms/models', { headers: { 'x-api-key': key } })), known)
      await db.query(`insert into model_benchmarks (model_id, name, category, score, unit, source_name, source_url)
        select distinct on ("modelId", name) "modelId", name, category, score, unit, 'Artificial Analysis', 'https://artificialanalysis.ai/' from jsonb_to_recordset($1::jsonb) as x("modelId" text, name text, category text, score float8, unit text)
        on conflict (model_id, name, source_name) do update set score = excluded.score, unit = excluded.unit, checked_at = ${now}`, [json(list)])
      scores = list.length
    } catch (e) { errors.push(`Artificial Analysis: ${errorText(e)}`) }
  }
  return { summary: `${models.length} modellen gecontroleerd, ${added} nieuw, ${changed} gewijzigd${scores ? `, ${scores} metingen` : ''}`, errors, added }
}

export async function saveModels(q: Query, models: CatalogModel[]): Promise<{ added: number; changed: number }> {
  const old = new Map((await q<Existing>(`select m.id, m.status, m.context_window, m.openness, p.input_usd, p.output_usd, p.cached_input_usd, p.platform from ai_models m
    left join lateral (select * from model_pricing where model_id = m.id order by valid_from desc, id desc limit 1) p on true`)).map((r) => [r.id, r]))
  // Alles uit de allereerste ronde bestond al; dat is geen ontdekking van deze week.
  const baseline = old.size === 0
  await q(`insert into providers (id, name) select distinct on (provider) provider, "providerName" from jsonb_to_recordset($1::jsonb) as x(provider text, "providerName" text) on conflict (id) do nothing`, [json(models)])
  await q(`insert into ai_models (id, provider_id, name, family, description, release_date, last_updated, knowledge_cutoff, categories, status, openness, api_available, context_window, max_output,
      input_modalities, output_modalities, platforms, aliases, source_name, source_url, version, baseline)
    select id, provider, name, family, description, "releaseDate", "lastUpdated", knowledge, arr(categories), status, openness, api, context, "maxOutput", arr(input), arr(output), arr(platforms), arr(aliases), "sourceName", "sourceUrl",
      substring(name from '\\d+(?:\\.\\d+)*'), $2
    from jsonb_to_recordset($1::jsonb) as x(id text, provider text, name text, family text, description text, "releaseDate" text, "lastUpdated" text, knowledge text, categories jsonb, status text, openness text, api text,
      context float8, "maxOutput" float8, input jsonb, output jsonb, platforms jsonb, aliases jsonb, "sourceName" text, "sourceUrl" text)
    on conflict (id) do update set name = excluded.name, family = coalesce(excluded.family, ai_models.family), description = coalesce(excluded.description, ai_models.description),
      release_date = coalesce(excluded.release_date, ai_models.release_date), last_updated = coalesce(excluded.last_updated, ai_models.last_updated), knowledge_cutoff = coalesce(excluded.knowledge_cutoff, ai_models.knowledge_cutoff),
      categories = excluded.categories, status = excluded.status, openness = case when excluded.openness = 'onbekend' then ai_models.openness else excluded.openness end, api_available = excluded.api_available,
      context_window = coalesce(excluded.context_window, ai_models.context_window), max_output = coalesce(excluded.max_output, ai_models.max_output), input_modalities = excluded.input_modalities, output_modalities = excluded.output_modalities,
      platforms = excluded.platforms, aliases = excluded.aliases, source_name = excluded.source_name, source_url = excluded.source_url, last_checked_at = now()`.replace(/arr\(("?\w+"?)\)/g, 'array(select jsonb_array_elements_text($1))'), [json(models), baseline])
  await q(`insert into model_capabilities (model_id, capability, value, source_url) select m, c, v, u from jsonb_to_recordset($1::jsonb) as x(m text, c text, v text, u text)
    on conflict (model_id, capability) do update set value = case when excluded.value = 'onbekend' then model_capabilities.value else excluded.value end, source_url = excluded.source_url, checked_at = now()`,
  [json(models.flatMap((m) => Object.entries(m.capabilities).map(([c, v]) => ({ m: m.id, c, v, u: m.sourceUrl }))))])

  const changes: { m: string; f: string; o: string | null; n: string | null; u: string }[] = [], prices: object[] = [], same: string[] = []
  let added = 0
  const touched = new Set<string>()
  for (const m of models) {
    const o = old.get(m.id), push = (f: string, a: unknown, b: unknown) => { changes.push({ m: m.id, f, o: a === null ? null : String(a), n: b === null ? null : String(b), u: m.sourceUrl }); touched.add(m.id) }
    if (!o) { added++; if (!baseline) changes.push({ m: m.id, f: 'toegevoegd', o: null, n: m.name, u: m.sourceUrl }) } else {
      if (o.status !== m.status) push('status', o.status, m.status)
      if (m.context !== null && o.context_window !== null && o.context_window !== m.context) push('contextvenster', o.context_window, m.context)
      if (m.openness !== 'onbekend' && o.openness !== 'onbekend' && o.openness !== m.openness) push('openheid', o.openness, m.openness)
    }
    if (m.price) {
      const p = m.price, equal = o && o.input_usd === p.input && o.output_usd === p.output && o.cached_input_usd === p.cached && o.platform === p.platform
      if (equal) same.push(m.id)
      else {
        prices.push({ m: m.id, i: p.input, o: p.output, c: p.cached, p: p.platform, u: m.sourceUrl })
        // Andere herkomst is geen prijswijziging.
        if (o && o.platform === p.platform && (o.input_usd !== p.input || o.output_usd !== p.output)) push('prijs', `$${o.input_usd} in, $${o.output_usd} uit`, `$${p.input} in, $${p.output} uit`)
      }
    }
  }
  await q(`insert into model_pricing (model_id, input_usd, output_usd, cached_input_usd, platform, source_url) select m, i, o, c, p, u from jsonb_to_recordset($1::jsonb) as x(m text, i float8, o float8, c float8, p text, u text)`, [json(prices)])
  await q(`update model_pricing set checked_at = now() where id in (select distinct on (model_id) id from model_pricing where model_id = any($1) order by model_id, valid_from desc, id desc)`, [same])
  await q(`insert into model_changes (model_id, field, old_value, new_value, source_url) select m, f, o, n, u from jsonb_to_recordset($1::jsonb) as x(m text, f text, o text, n text, u text)`, [json(changes)])
  return { added, changed: touched.size }
}
