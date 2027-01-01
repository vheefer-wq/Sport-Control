import type { Capability } from './catalog'

/** Modeladvies op basis van alleen bekende gegevens. Ontbreekt een gegeven, dan telt het niet mee en staat dat erbij. */
export interface AdviceModel {
  id: string; name: string; provider: string; status: string; openness: string; context: number | null
  priceIn: number | null; priceOut: number | null; speed: number | null; intelligence: number | null; coding: number | null; reasoning: number | null
  releaseDate: string | null; categories: string[]; capabilities: Partial<Record<Capability, string>>
}
export const PRIORITIES = { kwaliteit: 'Beste kwaliteit', kosten: 'Lage kosten', snelheid: 'Snel antwoord', context: 'Grote documenten' } as const
export type Priority = keyof typeof PRIORITIES
export const TASKS = {
  chat: { label: 'Vragen beantwoorden en schrijven', needs: [] }, coding: { label: 'Programmeren', needs: [] },
  agents: { label: 'Agent die tools gebruikt', needs: ['tools'] }, rag: { label: 'Antwoorden uit eigen documenten (RAG)', needs: [] },
  documenten: { label: 'Lange documenten analyseren', needs: ['lange_context'] }, beeld: { label: 'Afbeeldingen begrijpen', needs: ['beeld_begrijpen'] },
  beeld_maken: { label: 'Afbeeldingen maken', needs: ['beeld_maken'] }, video_maken: { label: 'Video maken', needs: ['video_maken'] },
  audio: { label: 'Spraak en audio', needs: ['audio_begrijpen'] }, redeneren: { label: 'Complexe analyse', needs: ['redeneren'] },
} as const satisfies Record<string, { label: string; needs: readonly Capability[] }>
export type Task = keyof typeof TASKS

/** Herkent de taak uit een beschrijving in gewone taal. */
export function detectTasks(text: string): Task[] {
  const t = text.toLowerCase()
  const rules: [Task, RegExp][] = [
    ['agents', /\bagents?\b|automatis|workflow|power automate|copilot studio|zelfstandig|actie.* uitvoer|boek|tool/], ['coding', /programm|\bcode|software|\bapi\b|debug|script|ontwikkelaar/],
    ['rag', /\brag\b|kennisbank|eigen documenten|sharepoint|interne documenten|handleiding|bedrijfsdocument/], ['documenten', /contract|lange? (document|rapport|tekst)|jaarverslag|honderden pagina/],
    ['beeld_maken', /(afbeelding|plaatje|foto|illustratie|beeld)\w*.*(mak|gener|ontwerp)|(mak|gener|ontwerp)\w*.*(afbeelding|plaatje|illustratie)/], ['video_maken', /video\w*.*(mak|gener)|(mak|gener)\w*.*video/],
    ['beeld', /(afbeelding|foto|scan|bon|factu|schermafbeelding)\w*.*(lees|lezen|herken|begrijp|analys|verwerk|uit)|factu|bonnen/], ['audio', /spraak|stem|audio|bellen|telefoon|transcri|vergadering/],
    ['redeneren', /analys|strateg|redener|wiskund|onderzoek|beslis/],
  ]
  const hits = rules.filter(([, re]) => re.test(t)).map(([k]) => k)
  return hits.length ? hits : ['chat']
}

export interface Advice { model: AdviceModel; score: number; strengths: string[]; unknown: string[] }

export function advise(models: AdviceModel[], opts: { tasks: Task[]; priority: Priority; openOnly: boolean }): Advice[] {
  const needs = [...new Set(opts.tasks.flatMap((t) => TASKS[t].needs as readonly Capability[]))]
  const maker = needs.some((n) => n === 'beeld_maken' || n === 'video_maken')
  const pool = models.filter((m) => m.status === 'actief' && (!opts.openOnly || m.openness === 'open') && needs.every((n) => m.capabilities[n] === 'ondersteund')
    && (maker || m.categories.includes('llm') || opts.tasks.includes('audio')))
  const rank = (get: (m: AdviceModel) => number | null, lower = false) => {
    const known = pool.map(get).filter((v): v is number => v !== null).sort((a, b) => a - b)
    return (m: AdviceModel) => {
      const v = get(m)
      if (v === null || known.length < 2) return null
      const r = known.filter((k) => k < v).length / (known.length - 1)
      return lower ? 1 - r : Math.min(1, r)
    }
  }
  const quality = rank((m) => opts.tasks.includes('coding') ? m.coding ?? m.intelligence : opts.tasks.includes('redeneren') ? m.reasoning ?? m.intelligence : m.intelligence)
  const cost = rank((m) => m.priceIn !== null && m.priceOut !== null ? m.priceIn * 3 + m.priceOut : null, true)
  const speed = rank((m) => m.speed), context = rank((m) => m.context), recent = rank((m) => m.releaseDate ? Date.parse(m.releaseDate.padEnd(10, '-01').slice(0, 10)) || null : null)
  const weight = { kwaliteit: [5, 1, 0.5, 1, 2], kosten: [2, 5, 1, 0.5, 1], snelheid: [2, 1, 5, 0.5, 1], context: [2, 1, 0.5, 5, 1] }[opts.priority]
  const parts = [['Kwaliteit in benchmarks', quality], ['Lage prijs', cost], ['Snelheid', speed], ['Groot contextvenster', context], ['Recent uitgebracht', recent]] as const
  return pool.map((model): Advice => {
    let sum = 0, total = 0
    const strengths: string[] = [], unknown: string[] = []
    parts.forEach(([label, fn], i) => {
      const v = fn(model)
      // Onbekend telt als een laag cijfer: zonder bewijs geen hoge plek.
      total += weight[i]!; sum += (v ?? 0.25) * weight[i]!
      if (v === null) unknown.push(label); else if (v >= 0.8) strengths.push(label)
    })
    if (opts.tasks.includes('coding') && model.categories.includes('coding')) { sum += 1; total += 1; strengths.push('Gemaakt voor code') }
    return { model, score: Math.round((sum / total) * 100), strengths, unknown }
  }).sort((a, b) => b.score - a.score || a.model.name.localeCompare(b.model.name))
}

/** Waar elk model in de vergelijking het sterkst is. Geen totaalwinnaar. */
export function strongestPer(models: AdviceModel[]): { label: string; ids: string[] }[] {
  const best = (label: string, get: (m: AdviceModel) => number | null, lower = false) => {
    const known = models.flatMap((m) => { const v = get(m); return v === null ? [] : [{ id: m.id, v }] })
    if (known.length < 2) return []
    const top = lower ? Math.min(...known.map((k) => k.v)) : Math.max(...known.map((k) => k.v))
    const ids = known.filter((k) => k.v === top).map((k) => k.id)
    return ids.length === known.length ? [] : [{ label, ids }]
  }
  const caps = (m: AdviceModel) => (['beeld_begrijpen', 'audio_begrijpen', 'video_begrijpen', 'beeld_maken', 'audio_maken', 'video_maken'] as const).filter((c) => m.capabilities[c] === 'ondersteund').length
  return [
    ...best('Algemene intelligentie', (m) => m.intelligence), ...best('Programmeren', (m) => m.coding), ...best('Redeneren', (m) => m.reasoning),
    ...best('Laagste kosten bij veel gebruik', (m) => m.priceIn !== null && m.priceOut !== null ? m.priceIn * 3 + m.priceOut : null, true),
    ...best('Snel antwoord', (m) => m.speed), ...best('Lange documenten', (m) => m.context), ...best('Beeld, audio en video samen', caps),
  ]
}
