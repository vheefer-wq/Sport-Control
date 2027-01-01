import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CAPABILITIES, CATEGORIES, type Category } from '@/core/catalog'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { eventsFor, getModel } from '@/server/queries'
import { Empty, Monogram, Out, Page, Section, Support } from '@/ui/base'
import { ModelActions, ReportButton } from '@/ui/client'
import { EventItem } from '@/ui/event'
import { day, fmt, release, tokens, usd } from '@/ui/format'

const OPEN: Record<string, string> = { open: 'Open weights', gesloten: 'Gesloten', onbekend: 'Onbekend' }
export default async function Model({ params }: PageProps<'/modellen/[...id]'>) {
  const id = (await params).id.map(decodeURIComponent).join('/'), user = await requireUser(), m = await getModel(user.id, id)
  if (!m) notFound()
  const [prices, changes, caps, events] = await Promise.all([
    q<{ id: string; input_usd: number | null; output_usd: number | null; platform: string; source_url: string; valid_from: Date; checked_at: Date }>('select id::text, input_usd, output_usd, platform, source_url, valid_from, checked_at from model_pricing where model_id = $1 order by valid_from desc, id desc', [id]),
    q<{ id: string; field: string; old_value: string | null; new_value: string | null; changed_at: Date }>('select id::text, field, old_value, new_value, changed_at from model_changes where model_id = $1 order by id desc limit 20', [id]),
    q<{ source_url: string; checked_at: Date }>('select source_url, checked_at from model_capabilities where model_id = $1 limit 1', [id]), eventsFor(user.id, 90)])
  const news = events.filter((e) => e.models.some((x) => x.id === id)).slice(0, 6), facts: [string, React.ReactNode][] = [
    ['Aanbieder', <Link key="a" className="link" href={`/modellen?aanbieder=${m.provider_id}`}>{m.provider_name}</Link>], ['Versie', m.version ?? 'Onbekend'], ['Release', release(m.release_date)], ['Laatste update', release(m.last_updated)], ['Status', m.status], ['Type', OPEN[m.openness]], ['Kennis tot', release(m.knowledge_cutoff)], ['API beschikbaar', m.api_available],
    ['Contextvenster', `${tokens(m.context_window)}${m.context_window ? ' tokens' : ''}`], ['Maximale uitvoer', `${tokens(m.max_output)}${m.max_output ? ' tokens' : ''}`], ['Gevonden via', m.platforms.join(', ')], ['Website', m.provider_website ? <Out key="w" href={m.provider_website}>Website</Out> : 'Onbekend'], ['API-documentatie', m.provider_docs ? <Out key="d" href={m.provider_docs}>Documentatie</Out> : 'Onbekend']]
  return <Page title={m.name} intro={<Link className="link" href="/modellen">Terug naar alle modellen</Link>} action={<Monogram name={m.provider_name} />}>
    <div className="mb-4 flex flex-wrap gap-1.5">{m.categories.map((c) => <span key={c} className="chip">{CATEGORIES[c as Category] ?? c}</span>)}</div>
    <div className="mb-2"><ModelActions id={m.id} name={m.name} follow={m.follow} favorite={m.favorite} later={m.later} /></div><p className="mb-6 text-xs text-soft">Bij Niet volgen krijg je geen nieuws meer over dit model. De gegevens blijven bewaard.</p>
    {m.description && <details className="panel mb-8 text-sm"><summary className="font-medium">Omschrijving van de aanbieder (Engels)</summary><p lang="en" className="mt-2 text-soft">{m.description}</p></details>}
    <div className="gap-8 lg:grid lg:grid-cols-2"><Section title="Algemeen"><dl className="panel divide-y divide-line !py-1 text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl></Section>
      <Section title="Mogelijkheden" aside={caps[0] && <Out href={caps[0].source_url}>Bron, {day(caps[0].checked_at)}</Out>}><dl className="panel divide-y divide-line !py-1">{Object.entries(CAPABILITIES).map(([k, n]) => <div key={k} className="flex justify-between gap-4 py-2 text-sm"><dt>{n}</dt><dd className="shrink-0 text-soft"><Support value={m.capabilities[k]} /></dd></div>)}</dl></Section></div>
    <div className="gap-8 lg:grid lg:grid-cols-2"><Section title="Prijs per miljoen tokens">{prices.length ? <div className="panel scroll-x"><table className="w-full text-left text-sm"><thead className="text-xs text-soft"><tr><th className="pb-2 font-normal">Vanaf</th><th className="pb-2 font-normal">Invoer</th><th className="pb-2 font-normal">Uitvoer</th><th className="pb-2 font-normal">Bron</th></tr></thead><tbody>{prices.map((p, i) => <tr key={p.id} className={i ? 'text-soft' : ''}><td className="py-1 pr-3">{day(p.valid_from)}</td><td className="num py-1 pr-3">{usd(p.input_usd)}</td><td className="num py-1 pr-3">{usd(p.output_usd)}</td><td className="py-1"><Out href={p.source_url}>{p.platform}</Out></td></tr>)}</tbody></table><p className="mt-2 text-xs text-soft">Laatst gecontroleerd: {day(prices[0]!.checked_at)}</p></div> : <Empty title="Prijs onbekend">Geen van de bronnen vermeldt een prijs per token.</Empty>}</Section>
      <Section title="Benchmarks en snelheid">{m.benchmarks.length ? <div className="panel"><dl className="divide-y divide-line text-sm">{m.benchmarks.map((b) => <div key={b.name} className="flex justify-between gap-4 py-2"><dt>{b.name}<span className="block text-xs text-soft"><Out href={b.url}>{b.source}</Out>, {day(b.checked)}</span></dt><dd className="num">{fmt(b.score, 1)}{b.unit && ` ${b.unit}`}</dd></div>)}</dl></div> : <Empty title="Geen metingen bekend">{process.env.ARTIFICIAL_ANALYSIS_API_KEY ? 'Artificial Analysis heeft dit model niet gemeten, of onder een andere naam.' : <>Stel <code className="num">ARTIFICIAL_ANALYSIS_API_KEY</code> in voor onafhankelijke metingen.</>}</Empty>}</Section></div>
    {changes.length > 0 && <Section title="Geschiedenis"><ul className="panel space-y-2 text-sm">{changes.map((c) => <li key={c.id}><span className="text-soft">{day(c.changed_at)}</span> {c.field === 'toegevoegd' ? 'Ontdekt en toegevoegd' : <>{c.field}: {c.old_value ?? 'onbekend'} → {c.new_value ?? 'onbekend'}</>}</li>)}</ul></Section>}
    <Section title="In het nieuws">{news.length ? <ul className="divide-y divide-line border-y border-line">{news.map((e) => <EventItem key={e.id} e={e} />)}</ul> : <Empty title="Geen berichten in de laatste 90 dagen" />}</Section>
    <p className="mb-2 text-xs text-soft">Laatst gecontroleerd: {day(m.last_checked_at)} via <Out href={m.source_url}>{m.source_name}</Out></p><ReportButton type="model" id={m.id} />
  </Page>
}
