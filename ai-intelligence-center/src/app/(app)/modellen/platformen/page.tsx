import Link from 'next/link'
import { PLATFORM_ASPECTS } from '@/seed/base'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { bench, eventsFor, listModels } from '@/server/queries'
import { MODEL_TABS, Out, Page, Section, Support } from '@/ui/base'
import { ReportButton } from '@/ui/client'
import { eventTitle } from '@/ui/event'
import { day, fmt } from '@/ui/format'

export const metadata = { title: 'ChatGPT en concurrenten' }
const ALL = ['ChatGPT', 'Claude', 'Gemini', 'Grok', 'Perplexity'], MAKER: Record<string, string | null> = { ChatGPT: 'openai', Claude: 'anthropic', Gemini: 'google', Grok: 'xai', Perplexity: 'perplexity' }
export default async function Platforms({ searchParams }: PageProps<'/modellen/platformen'>) {
  const user = await requireUser(), want = [(await searchParams).p ?? []].flat().filter((p) => ALL.includes(p)), shown = want.length ? ALL.filter((p) => p === 'ChatGPT' || want.includes(p)) : ALL
  const [rows, models, events] = await Promise.all([q<{ platform: string; feature: string; status: string; note: string | null; source_url: string; checked_at: string }>('select * from platform_features'), listModels(user.id), eventsFor(user.id, 21)])
  const best = (p: string) => models.filter((m) => m.provider_id === MAKER[p]).flatMap((m) => { const b = bench(m, 'intelligentie'); return b ? [{ name: m.name, score: b.score }] : [] }).sort((a, b) => b.score - a.score)[0]
  return <Page title="ChatGPT en concurrenten" intro="Wat officiële pagina's vermelden. Onbekend betekent dat het daar niet duidelijk staat, niet dat het ontbreekt." tabs={MODEL_TABS}>
    <form className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm"><span>ChatGPT naast:</span>{ALL.slice(1).map((p) => <label key={p} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="p" value={p} defaultChecked={shown.includes(p)} className="size-5 accent-[var(--accent)]" />{p}</label>)}<button className="btn">Toon</button></form>
    <div className="scroll-x mb-8 rounded-lg border border-line bg-panel" tabIndex={0} role="region" aria-label="Platformvergelijking"><table className="w-full text-left text-sm" style={{ minWidth: `${8 + shown.length * 12}rem` }}><thead><tr className="border-b border-line"><th className="sticky left-0 w-32 bg-panel p-3 text-xs font-normal text-soft">Onderdeel</th>{shown.map((p) => <th key={p} className="p-3">{p}</th>)}</tr></thead><tbody>
      <tr className="border-b border-line align-top"><th scope="row" className="sticky left-0 bg-panel p-3 text-xs font-normal text-soft">Intelligentie, hoogste gemeten model</th>{shown.map((p) => { const b = best(p); return <td key={p} className="p-3">{b ? <><span className="num">{fmt(b.score, 1)}</span><span className="block text-xs text-soft">{b.name}</span></> : <Support value="onbekend" />}</td> })}</tr>
      {PLATFORM_ASPECTS.map((f) => <tr key={f} className="border-b border-line align-top"><th scope="row" className="sticky left-0 bg-panel p-3 text-xs font-normal text-soft">{f}</th>{shown.map((p) => { const r = rows.find((x) => x.platform === p && x.feature === f); return <td key={p} className="p-3"><Support value={r?.status} />{r?.note && <p className="mt-1 text-xs text-soft">{r.note}</p>}{r && r.status !== 'onbekend' && <p className="mt-1 text-xs"><Out href={r.source_url}>Bron</Out></p>}</td> })}</tr>)}
      <tr className="align-top"><th scope="row" className="sticky left-0 bg-panel p-3 text-xs font-normal text-soft">Gebruiksgemak</th><td colSpan={shown.length} className="p-3 text-soft">Niet objectief te meten. Probeer dezelfde opdracht in twee platformen en vergelijk zelf.</td></tr></tbody></table></div>
    <p className="mb-8 text-xs text-soft">Gecontroleerd op {day(rows[0]?.checked_at ?? null)}. Deze tabel verandert niet vanzelf. Nieuwe ontwikkelingen staan hieronder en komen wel elke dag binnen.</p>
    <Section title="Recente ontwikkelingen"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{shown.filter((p) => MAKER[p]).map((p) => { const list = events.filter((e) => e.provider_id === MAKER[p]).slice(0, 4); return <div key={p} className="panel"><h3 className="mb-2 text-sm">{p}</h3>{list.length ? <ul className="space-y-2 text-sm">{list.map((e) => <li key={e.id}><Link className="link" href={`/nieuws/${e.id}`}>{eventTitle(e)}</Link></li>)}</ul> : <p className="text-sm text-soft">Geen berichten in de laatste drie weken.</p>}</div> })}</div></Section><ReportButton type="platform" id="vergelijking" />
  </Page>
}
