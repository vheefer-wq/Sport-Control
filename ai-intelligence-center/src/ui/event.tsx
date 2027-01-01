import { Layers } from 'lucide-react'
import Link from 'next/link'
import type { Scored } from '@/server/queries'
import { CONTENT_KIND, Impact, Out, SOURCE_KIND } from './base'
import { day } from './format'

export const eventTitle = (e: { title: string; title_nl: string | null }) => e.title_nl ?? e.title
export const primary = (e: Scored) => e.articles.find((a) => a.primary) ?? e.articles[0]

export function EventMeta({ e }: { e: Scored }) {
  return <div className="flex flex-wrap items-center gap-1.5"><Impact value={e.impact} /><span className="chip" title={e.reasons.join(', ') || 'Geen bijzondere aanwijzingen'}>Relevantie <span className="num text-ink">{e.score}</span></span><span className="chip">{SOURCE_KIND[e.source_kind]}</span>
    {CONTENT_KIND[e.content_kind] && <span className={`chip ${e.content_kind === 'gerucht' ? 'border-warn text-warn' : ''}`}>{CONTENT_KIND[e.content_kind]}</span>}{e.follow_up_of && <span className="chip">Vervolg</span>}{e.articles.length > 1 && <span className="chip"><Layers className="size-3" aria-hidden />{e.articles.length} berichten</span>}{e.status !== 'verwerkt' && <span className="chip">Nog in het Engels</span>}</div>
}
export function EventItem({ e }: { e: Scored }) {
  const p = primary(e)
  return <li className="relative py-4">
    <p className="mb-1 flex flex-wrap gap-x-2 text-xs text-soft">{!e.read && <span className="flex items-center gap-1.5 font-medium text-accent"><i className="size-1.5 rounded-full bg-accent" aria-hidden />Nieuw</span>}<span>{p?.source}</span><span>{day(e.published_at)}</span></p>
    <h3 className={`text-[15px] ${e.read ? 'font-medium text-soft' : ''}`}><Link href={`/nieuws/${e.id}`} className="after:absolute after:inset-0 hover:underline" lang={e.title_nl ? undefined : 'en'}>{eventTitle(e)}</Link></h3>
    <p className="mb-2 mt-1 line-clamp-2 text-sm text-soft" lang={e.summary_nl ? undefined : 'en'}>{e.summary_nl ?? p?.excerpt}</p><EventMeta e={e} />
  </li>
}
/** Briefingkaart: de kern direct leesbaar, zonder door te klikken. */
export function BriefItem({ e, n }: { e: Scored; n: number }) {
  const p = primary(e), c = e.card
  return <li className="panel"><div className="flex gap-3"><span className="num pt-0.5 text-sm text-soft">{n}</span><div className="min-w-0 flex-1">
    <h3 className={e.read ? 'text-soft' : ''}><Link href={`/nieuws/${e.id}`} className="hover:underline" lang={e.title_nl ? undefined : 'en'}>{eventTitle(e)}</Link></h3><p className={`my-2 text-sm text-soft ${c ? '' : 'line-clamp-4'}`} lang={e.summary_nl ? undefined : 'en'}>{e.summary_nl ?? p?.excerpt}</p>
    {c && <details className="mb-3 text-sm"><summary className="inline-flex min-h-9 items-center font-medium text-accent">Wat is er nieuw en wat kan ik ermee?</summary><dl className="mt-1 grid gap-3 sm:grid-cols-2">{([['Wat is er precies nieuw?', c.wat_nieuw], ['Waarom is dit belangrijk?', c.waarom_belangrijk], ['Wat kan ik hiermee?', c.praktisch], ['Voor wie?', c.voor_wie]] as const).map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-soft">{v}</dd></div>)}</dl></details>}
    <EventMeta e={e} />{p && <p className="mt-2 text-xs text-soft">{day(e.published_at)} · <Out href={p.url}>{p.source}</Out></p>}
  </div></div></li>
}
