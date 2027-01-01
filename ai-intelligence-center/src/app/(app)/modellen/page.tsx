import Link from 'next/link'
import { CATEGORIES, type Category } from '@/core/catalog'
import { requireUser } from '@/server/auth'
import { lastSuccess, listModels, loadPreferences } from '@/server/queries'
import { Empty, MODEL_TABS, Monogram, Page } from '@/ui/base'
import { Filters, ModelActions } from '@/ui/client'
import { moment, release, tokens, usd } from '@/ui/format'

export const metadata = { title: 'AI-modellen' }
const SHOW: [string, string][] = [['', 'Alle'], ['gevolgd', 'Gevolgd'], ['favoriet', 'Favorieten'], ['later', 'Later bekijken'], ['nieuw', 'Nieuw'], ['uit', 'Niet gevolgd']]
const STEP = 40
export default async function Models({ searchParams }: PageProps<'/modellen'>) {
  const p = await searchParams, s = (k: string) => String(p[k] ?? ''), user = await requireUser(), [all, prefs, success] = await Promise.all([listModels(user.id), loadPreferences(user.id), lastSuccess()])
  const show = s('toon'), cat = s('categorie'), maker = s('aanbieder'), open = s('open') === '1', old = s('oud') === '1', find = s('zoek').toLowerCase().trim(), count = Math.max(STEP, Number(s('aantal')) || STEP)
  const off = (m: (typeof all)[number]) => m.follow === 'niet_volgen' || prefs.providers[m.provider_id] === false
  const list = all.filter((m) => (show === 'gevolgd' ? m.follow === 'volgen' : show === 'favoriet' ? m.favorite : show === 'later' ? m.later : show === 'nieuw' ? m.is_new : show === 'uit' ? off(m) : true)
    && (!cat || m.categories.includes(cat)) && (!maker || m.provider_id === maker) && (!open || m.openness === 'open') && (old || show || m.status === 'actief') && (!find || `${m.name} ${m.provider_name} ${m.id}`.toLowerCase().includes(find)))
  // Losse varianten van Hugging Face zonder prijs staan na de modellen die je via een API kunt gebruiken.
  const loose = (m: (typeof all)[number]) => Number(m.input_usd === null && m.platforms.every((x) => x === 'Hugging Face'))
  list.sort((a, b) => Number(b.favorite) - Number(a.favorite) || loose(a) - loose(b) || (b.release_date ?? '').localeCompare(a.release_date ?? '') || a.name.localeCompare(b.name))
  const makers = [...new Map(all.map((m) => [m.provider_id, m.provider_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const url = (o: Record<string, string>) => `/modellen?${new URLSearchParams(Object.entries({ toon: show, categorie: cat, aanbieder: maker, open: open ? '1' : '', oud: old ? '1' : '', zoek: find, ...o }).filter(([, v]) => v))}`
  return <Page title="AI Model Radar" intro={`${all.length} modellen van ${makers.length} aanbieders. Laatst bijgewerkt: ${moment(success)}.`} tabs={MODEL_TABS}>
    <div className="scroll-x -mx-4 mb-4 flex gap-2 px-4 sm:mx-0 sm:px-0">{SHOW.map(([v, n]) => <Link key={v} href={url({ toon: v })} aria-current={show === v ? 'true' : undefined} className={`btn !min-h-10 !px-3 whitespace-nowrap ${show === v ? 'border-accent' : 'text-soft'}`}>{n}</Link>)}</div>
    <Filters active={[cat, maker, open, old, find].filter(Boolean).length}><form className="mb-5 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">{show && <input type="hidden" name="toon" value={show} />}
      <label className="text-xs text-soft">Zoeken<input className="field mt-1" name="zoek" type="search" defaultValue={find} /></label>
      <label className="text-xs text-soft">Categorie<select className="field mt-1" name="categorie" defaultValue={cat}><option value="">Alle categorieën</option>{Object.entries(CATEGORIES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label className="text-xs text-soft">Aanbieder<select className="field mt-1" name="aanbieder" defaultValue={maker}><option value="">Alle aanbieders</option>{makers.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <button className="btn self-end">Filter</button>
      <div className="flex flex-wrap gap-x-6 text-sm sm:col-span-4"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="open" value="1" defaultChecked={open} className="size-5 accent-[var(--accent)]" />Alleen open-weight</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="oud" value="1" defaultChecked={old} className="size-5 accent-[var(--accent)]" />Ook verouderde modellen</label></div></form></Filters>
    <p className="mb-2 text-sm text-soft" role="status">{list.length} {list.length === 1 ? 'model' : 'modellen'}</p>
    {list.length ? <ul className="divide-y divide-line border-y border-line">{list.slice(0, count).map((m) => <li key={m.id} className={`flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between ${off(m) ? 'opacity-70' : ''}`}>
      <div className="flex min-w-0 gap-3"><Monogram name={m.provider_name} /><div className="min-w-0"><h2 className="text-xl"><Link className="hover:underline" href={`/modellen/${m.id}`}>{m.name}</Link>{m.is_new && <span className="ml-2 text-xs font-medium text-accent">Nieuw</span>}</h2><p className="text-[15px] text-soft">{m.provider_name}, {m.release_date ? release(m.release_date) : 'release onbekend'}{m.status !== 'actief' && `, ${m.status}`}</p>
        {m.input_usd !== null || m.context_window !== null ? <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{[['Invoer', usd(m.input_usd)], ['Uitvoer', usd(m.output_usd)], ['Context', tokens(m.context_window)]].map(([k, v]) => <div key={k}><dt className="text-[13px] text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl> : null}<div className="mt-2 flex flex-wrap gap-1">{m.categories.filter((c) => c !== 'llm').slice(0, 3).map((c) => <span key={c} className="chip">{CATEGORIES[c as Category] ?? c}</span>)}</div></div></div>
      <ModelActions id={m.id} name={m.name} follow={m.follow} favorite={m.favorite} later={m.later} compact /></li>)}</ul> : <Empty title={all.length ? 'Geen modellen met deze filters' : 'De catalogus is nog leeg'}>{all.length ? <Link className="link" href="/modellen">Wis alle filters</Link> : 'Start een synchronisatie op het dashboard.'}</Empty>}
    {list.length > count && <Link scroll={false} className="btn mt-4 w-full" href={url({ aantal: String(count + STEP) })}>Toon meer</Link>}
    {list.length > 0 && <p className="mt-4 text-xs text-soft">Prijzen in dollar per miljoen tokens.</p>}
  </Page>
}
