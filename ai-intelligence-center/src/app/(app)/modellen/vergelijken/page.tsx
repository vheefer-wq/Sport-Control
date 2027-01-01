import Link from 'next/link'
import { strongestPer } from '@/core/advice'
import { CAPABILITIES } from '@/core/catalog'
import { requireUser } from '@/server/auth'
import { listModels } from '@/server/queries'
import { toAdvice } from '@/server/view'
import { Empty, MODEL_TABS, Page, Section, Support } from '@/ui/base'
import { ComparePicker } from '@/ui/compare'
import { fmt, release, tokens, usd } from '@/ui/format'

export const metadata = { title: 'Modellen vergelijken' }
export default async function Compare({ searchParams }: PageProps<'/modellen/vergelijken'>) {
  const user = await requireUser(), all = await listModels(user.id), ids = [(await searchParams).m ?? []].flat()
  const picked = ids.flatMap((id) => all.find((m) => m.id === id) ?? []).slice(0, 4), a = picked.map(toAdvice), strong = strongestPer(a), score = (v: number | null) => v === null ? 'Onbekend' : fmt(v, 1)
  const rows: [string, (i: number) => React.ReactNode][] = [
    ['Intelligentie (index)', (i) => score(a[i]!.intelligence)], ['Redeneren (GPQA of HLE)', (i) => score(a[i]!.reasoning)], ['Coding (index)', (i) => score(a[i]!.coding)], ['Snelheid (tokens/s)', (i) => score(a[i]!.speed)], ['Invoer per mln tokens', (i) => usd(a[i]!.priceIn)], ['Uitvoer per mln tokens', (i) => usd(a[i]!.priceOut)], ['Contextvenster', (i) => tokens(a[i]!.context)],
    ['Beschikbaar via', (i) => picked[i]!.platforms.join(', ')], ['Type', (i) => picked[i]!.openness === 'open' ? 'Open weights' : picked[i]!.openness], ['Release', (i) => release(picked[i]!.release_date)], ['Gebruiksgemak', () => 'Niet objectief gemeten'],
    ...Object.entries(CAPABILITIES).map(([k, n]): [string, (i: number) => React.ReactNode] => [n, (i) => <Support key={k} value={picked[i]!.capabilities[k]} />])]
  return <Page title="Modellen vergelijken" intro="Zet twee tot vier modellen naast elkaar. Elk model kan ergens anders het sterkst in zijn, dus er is geen algemene winnaar." tabs={MODEL_TABS}>
    <ComparePicker selected={picked.map((m) => m.id)} models={all.filter((m) => m.status === 'actief' || ids.includes(m.id)).sort((a, b) => (b.release_date ?? '').localeCompare(a.release_date ?? '')).map((m) => ({ id: m.id, name: m.name, provider: m.provider_name, star: m.favorite }))} />
    {picked.length < 2 ? <Empty title="Kies minstens twee modellen">Je favorieten staan bovenaan de lijst.</Empty> : <><Section title="Het sterkst voor"><div className="panel">{strong.length ? <dl className="grid gap-3 text-sm sm:grid-cols-2">{strong.map((s) => <div key={s.label}><dt className="text-soft">{s.label}</dt><dd className="font-medium">{s.ids.map((id) => picked.find((m) => m.id === id)!.name).join(', ')}</dd></div>)}</dl> : <p className="text-sm text-soft">De bekende gegevens verschillen niet, of ontbreken.</p>}<p className="mt-3 text-xs text-soft">Alleen gebaseerd op gegevens die bij minstens twee van deze modellen bekend zijn.</p></div></Section>
      <Section title="Naast elkaar"><div className="scroll-x rounded-lg border border-line bg-panel" tabIndex={0} role="region" aria-label="Vergelijkingstabel"><table className="w-full min-w-[34rem] text-left text-sm"><thead><tr className="border-b border-line"><th className="sticky left-0 w-36 bg-panel p-3 text-xs font-normal text-soft">Kenmerk</th>{picked.map((m) => <th key={m.id} className="p-3 align-bottom"><Link className="hover:underline" href={`/modellen/${m.id}`}>{m.name}</Link><span className="block text-xs font-normal text-soft">{m.provider_name}</span></th>)}</tr></thead><tbody>{rows.map(([n, f]) => <tr key={n} className="border-b border-line last:border-0"><th scope="row" className="sticky left-0 bg-panel p-3 text-xs font-normal text-soft">{n}</th>{picked.map((m, i) => <td key={m.id} className="p-3">{f(i)}</td>)}</tr>)}</tbody></table></div><p className="mt-2 text-xs text-soft">Bron en datum van elk gegeven staan op de modelpagina.</p></Section></>}
  </Page>
}
