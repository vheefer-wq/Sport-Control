import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { eventsFor, type Scored } from '@/server/queries'
import { Empty, NEWS_TABS, Page } from '@/ui/base'
import { EventItem } from '@/ui/event'
import { Filters } from '@/ui/client'
import { near } from '@/ui/format'

const paper = (e: Scored) => e.impact === 'laag' && e.articles.every((a) => a.source_id === 'arxiv')
/** Onderzoekspapers komen met tientallen tegelijk; ze staan ingeklapt onder het andere nieuws van die dag. */
function Day({ items }: { items: Scored[] }) {
  const news = items.filter((e) => !paper(e)), papers = items.filter(paper)
  return <>{news.length > 0 && <ul className="divide-y divide-line">{news.map((e) => <EventItem key={e.id} e={e} date={false} />)}</ul>}
    {papers.length > 0 && <details className="border-t border-line"><summary className="flex min-h-14 items-center justify-between gap-3 font-medium"><span>{papers.length} {papers.length === 1 ? 'onderzoekspaper' : 'onderzoekspapers'}</span><span className="text-[15px] text-soft">Openen</span></summary><ul className="divide-y divide-line">{papers.map((e) => <EventItem key={e.id} e={e} lines={1} date={false} />)}</ul></details>}</>
}
export const metadata = { title: 'Nieuws & Intelligence' }
export default async function News({ searchParams }: PageProps<'/nieuws'>) {
  const p = await searchParams, s = (k: string) => String(p[k] ?? ''), user = await requireUser(), show = s('toon'), topic = s('onderwerp'), impact = s('impact'), sort = s('volgorde'), find = s('zoek').toLowerCase().trim(), count = Math.max(30, Number(s('aantal')) || 30)
  const [all, topics] = await Promise.all([eventsFor(user.id, 45), q<{ slug: string; name: string }>('select slug, name from news_topics where user_id is null or user_id = $1 order by user_id nulls last, name', [user.id])])
  const list = all.filter((e) => (show !== 'ongelezen' || !e.read) && (show !== 'officieel' || e.source_kind === 'officieel') && (!topic || e.topics.some((t) => t.slug === topic)) && (!impact || e.impact === impact) && (!find || `${e.title} ${e.title_nl ?? ''} ${e.summary_nl ?? ''} ${e.articles[0]?.excerpt ?? ''}`.toLowerCase().includes(find)))
  const at = (e: (typeof all)[number]) => e.baseline ? 0 : (e.published_at ?? e.first_seen_at).getTime()
  list.sort((a, b) => sort === 'relevant' ? b.score - a.score || at(b) - at(a) : at(b) - at(a))
  const groups: [string, typeof list][] = []
  for (const e of list.slice(0, count)) { const d = e.baseline ? 'Datum onbekend' : near(e.published_at ?? e.first_seen_at), last = groups.at(-1); if (last?.[0] === d) last[1].push(e); else groups.push([d, [e]]) }
  const url = (o: Record<string, string>) => `/nieuws?${new URLSearchParams(Object.entries({ toon: show, onderwerp: topic, impact, volgorde: sort, zoek: find, ...o }).filter(([, v]) => v))}`
  return <Page title="Nieuws & Intelligence" intro="Dezelfde aankondiging uit meerdere bronnen staat er één keer." tabs={NEWS_TABS}>
    <div className="scroll-x -mx-4 mb-4 flex gap-2 px-4 sm:mx-0 sm:px-0">{[['', 'Alles'], ['ongelezen', 'Ongelezen'], ['officieel', 'Officiële bronnen']].map(([v, n]) => <Link key={v} href={url({ toon: v! })} aria-current={show === v ? 'true' : undefined} className={`btn !min-h-10 !px-3 whitespace-nowrap ${show === v ? 'border-accent' : 'text-soft'}`}>{n}</Link>)}</div>
    <Filters active={[topic, impact, sort, find].filter(Boolean).length}><form className="mb-4 grid gap-3 sm:grid-cols-[2fr_1.5fr_1fr_1fr_auto]">{show && <input type="hidden" name="toon" value={show} />}<label className="text-xs text-soft">Zoeken<input className="field mt-1" name="zoek" type="search" defaultValue={find} /></label>
      <label className="text-xs text-soft">Onderwerp<select className="field mt-1" name="onderwerp" defaultValue={topic}><option value="">Alle onderwerpen</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label><label className="text-xs text-soft">Impact<select className="field mt-1" name="impact" defaultValue={impact}><option value="">Alle</option><option value="hoog">Hoog</option><option value="gemiddeld">Gemiddeld</option><option value="laag">Laag</option></select></label>
      <label className="text-xs text-soft">Volgorde<select className="field mt-1" name="volgorde" defaultValue={sort}><option value="">Nieuwste eerst</option><option value="relevant">Meest relevant</option></select></label><button className="btn self-end">Filter</button></form></Filters>
    <p role="status" className="text-sm text-soft">{list.length} {list.length === 1 ? 'bericht' : 'berichten'}</p>
    {list.length ? sort === 'relevant' ? <ul className="divide-y divide-line">{list.slice(0, count).map((e) => <EventItem key={e.id} e={e} />)}</ul> : groups.map(([d, items]) => <section key={d} className="mt-8 first:mt-4"><h2 className="border-b border-line pb-2 text-[1.375rem]">{d}</h2><Day items={items} /></section>) : <div className="mt-3"><Empty title="Geen berichten gevonden">{all.length ? <Link className="link" href="/nieuws">Wis alle filters</Link> : 'Start een synchronisatie op het dashboard.'}</Empty></div>}
    {list.length > count && <Link scroll={false} className="btn mt-4 w-full" href={url({ aantal: String(count + 30) })}>Toon meer</Link>}
  </Page>
}
