import { ArrowRight, Building2, Cpu, FlaskConical, Layers, MessageCircle, Newspaper, Scale, ShieldAlert, Workflow, Wrench, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { Scored } from '@/server/queries'
import { CONTENT_KIND, Impact, SOURCE_KIND } from './base'
import { near } from './format'

export const eventTitle = (e: { title: string; title_nl: string | null }) => e.title_nl ?? e.title
export const primary = (e: Scored) => e.articles.find((a) => a.primary) ?? e.articles[0]
const lang = (nl: string | null) => nl ? undefined : 'en'

/** Eén soort per bericht, zodat je aan het pictogram en het woord ziet waar het over gaat. */
export function kindOf(e: Scored): { name: string; Icon: LucideIcon } {
  const has = (...s: string[]) => e.topics.some((t) => s.includes(t.slug))
  if (e.impact === 'hoog' && has('nieuwe-modellen')) return { name: 'Nieuw model', Icon: Cpu }
  if (has('security')) return { name: 'Veiligheid', Icon: ShieldAlert }
  if (e.content_kind === 'onderzoek' || e.articles.every((a) => a.source_id === 'arxiv')) return { name: 'Onderzoek', Icon: FlaskConical }
  if (e.topics.some((t) => t.slug.startsWith('chatgpt'))) return { name: 'ChatGPT', Icon: MessageCircle }
  if (has('wetgeving')) return { name: 'Regels', Icon: Scale }
  if (has('nieuwe-modellen')) return { name: 'AI-model', Icon: Cpu }
  if (has('ai-agents', 'automatisering', 'copilot-studio', 'power-platform')) return { name: 'Agents', Icon: Workflow }
  if (has('coding', 'api', 'tools')) return { name: 'Voor makers', Icon: Wrench }
  if (has('bedrijfsleven', 'startups', 'consultancy')) return { name: 'Bedrijven', Icon: Building2 }
  return { name: 'AI-nieuws', Icon: Newspaper }
}
/** Alleen wat afwijkt is een label waard. Alle details staan op de pagina van het bericht. */
export function EventMeta({ e, full }: { e: Scored; full?: boolean }) {
  const kind = CONTENT_KIND[e.content_kind]
  return <div className="flex flex-wrap items-center gap-1.5 empty:hidden">{(full || e.impact === 'hoog') && <Impact value={e.impact} />}{full && <><span className="chip" title={e.reasons.join(', ') || 'Geen bijzondere aanwijzingen'}>Relevantie <span className="num text-ink">{e.score}</span></span><span className="chip">{SOURCE_KIND[e.source_kind]}</span></>}
    {kind && (full || e.content_kind === 'gerucht') && <span className={`chip ${e.content_kind === 'gerucht' ? 'text-warn' : ''}`}>{kind}</span>}{full && e.follow_up_of && <span className="chip">Vervolg</span>}{e.articles.length > 1 && <span className="chip"><Layers className="size-3" aria-hidden />{e.articles.length} berichten</span>}</div>
}
/** Eén regel nieuws: pictogram, kop en de kern. De hele rij is aan te tikken. */
export function EventItem({ e, lines = 2, date = true }: { e: Scored; lines?: 1 | 2; date?: boolean }) {
  const p = primary(e), { name, Icon } = kindOf(e), top = e.impact === 'hoog'
  return <li className="relative flex gap-4 py-4">
    <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-xl ${top ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}><Icon className="size-5" /></span>
    <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-2 text-[13px] text-soft">{!e.read && <i className="size-2 rounded-full bg-alert" role="img" aria-label="Nieuw voor jou" />}<span className="font-medium text-ink">{name}</span><span>{p?.source}{date && `, ${near(e.published_at).toLowerCase()}`}</span></p>
      <h3 className={`mt-0.5 text-lg leading-snug ${e.read ? 'text-soft' : ''}`}><Link href={`/nieuws/${e.id}`} className="after:absolute after:inset-0 hover:underline" lang={lang(e.title_nl)}>{eventTitle(e)}</Link></h3>
      <p className={`mt-1 text-[15px] leading-normal text-soft ${lines === 1 ? 'line-clamp-1' : 'line-clamp-2'}`} lang={lang(e.summary_nl)}>{e.summary_nl ?? p?.excerpt}</p>
      {(e.articles.length > 1 || e.content_kind === 'gerucht') && <div className="mt-2"><EventMeta e={{ ...e, impact: 'laag' }} /></div>}</div>
  </li>
}
/** Het belangrijkste bericht, groot bovenaan. */
export function Lead({ e }: { e: Scored }) {
  const p = primary(e), { name, Icon } = kindOf(e)
  return <article className="relative flex h-full flex-col rounded-3xl bg-accent p-6 text-accent-ink sm:p-8">
    <p className="mb-5 flex items-center gap-2.5 text-[15px] font-semibold"><Icon className="size-6" aria-hidden />{name}<span className="font-normal">{near(e.published_at)}</span></p>
    <h2 className="text-[1.875rem] leading-[1.08] sm:text-[2.75rem]"><Link href={`/nieuws/${e.id}`} className="after:absolute after:inset-0 hover:underline" lang={lang(e.title_nl)}>{eventTitle(e)}</Link></h2>
    <p className="mt-4 line-clamp-5 max-w-[60ch] text-[17px] leading-normal" lang={lang(e.summary_nl)}>{e.summary_nl ?? p?.excerpt}</p>
    {e.card && <p className="mt-4 max-w-[60ch] text-[17px] leading-normal"><strong>Waarom dit telt:</strong> {e.card.waarom_belangrijk}</p>}
    <p className="mt-auto flex items-center justify-between gap-3 pt-6 text-[15px] font-semibold"><span className="flex items-center gap-2">Lees verder<ArrowRight className="size-5" aria-hidden /></span><span className="font-normal">{p?.source}</span></p>
  </article>
}
