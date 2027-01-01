import { Check, CircleAlert, CircleHelp, ExternalLink, Minus } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { SubTabs } from './nav'

export function Page({ title, intro, tabs, action, children }: { title: string; intro?: ReactNode; tabs?: [string, string][]; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h1 className="text-[2rem] sm:text-[2.5rem]">{title}</h1>{intro && <p className="mt-2 max-w-2xl text-soft">{intro}</p>}</div>{action}
      </header>
      {tabs && <SubTabs tabs={tabs} />}
      <div className="rise">{children}</div>
    </div>
  )
}
export const Section = ({ title, aside, id, children }: { title: string; aside?: ReactNode; id?: string; children: ReactNode }) => (
  <section id={id} className="mb-10"><div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[1.375rem]">{title}</h2>{aside && <div className="text-sm text-soft">{aside}</div>}</div>{children}</section>
)
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="panel text-sm"><p className="font-medium">{title}</p>{children && <div className="mt-1 text-soft">{children}</div>}</div>
export const Notice = ({ children }: { children: ReactNode }) => <div className="mb-5 flex gap-3 rounded-2xl bg-panel p-4 text-sm"><CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden /><div>{children}</div></div>
export const Stat = ({ label, value, href, note }: { label: string; value: ReactNode; href?: string; note?: string }) => {
  const body = <><p className="text-[13px] text-soft">{label}</p><p className="mt-1 font-head text-[1.75rem] font-bold leading-tight">{value}</p>{note && <p className="text-xs text-soft">{note}</p>}</>
  return href ? <Link href={href} className="panel block !p-4 transition-colors hover:bg-raised">{body}</Link> : <div className="panel !p-4">{body}</div>
}
export const Out = ({ href, children }: { href: string; children: ReactNode }) => <a className="link inline-flex items-center gap-1 [overflow-wrap:anywhere]" href={href} target="_blank" rel="noreferrer">{children}<ExternalLink className="size-3 shrink-0" aria-label="opent in nieuw tabblad" /></a>

const VALUE = { ondersteund: [Check, 'text-good', 'Ondersteund'], niet_ondersteund: [Minus, 'text-soft', 'Niet ondersteund'], onbekend: [CircleHelp, 'text-soft', 'Onbekend'] } as const
export function Support({ value, label = true }: { value: string | undefined; label?: boolean }) {
  const [Icon, color, text] = VALUE[(value ?? 'onbekend') as keyof typeof VALUE] ?? VALUE.onbekend
  return <span className="inline-flex items-center gap-1.5 text-sm"><Icon className={`size-4 shrink-0 ${color}`} aria-hidden />{label ? text : <span className="sr-only">{text}</span>}</span>
}
export const Impact = ({ value }: { value: 'hoog' | 'gemiddeld' | 'laag' }) => (
  <span className="chip" title={`Impact: ${value}`}><span aria-hidden className="flex items-end gap-px">{[1, 2, 3].map((n) => <i key={n} className={`w-1 rounded-[1px] ${n <= { laag: 1, gemiddeld: 2, hoog: 3 }[value] ? 'bg-accent' : 'bg-soft/40'}`} style={{ height: 3 + n * 3 }} />)}</span>{{ hoog: 'Hoge', gemiddeld: 'Gemiddelde', laag: 'Lage' }[value]} impact</span>
)
export const Monogram = ({ name }: { name: string }) => <span aria-hidden className="num grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-sm font-semibold text-soft">{name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?'}</span>

/** Liggende staaf met waarde in tekst ernaast; de kleur draagt geen betekenis. */
export function Bars({ rows, max, unit = '' }: { rows: { key: string; label: ReactNode; value: number; text?: string; note?: string }[]; max?: number; unit?: string }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value))
  return <ul className="space-y-3">{rows.map((r) => (
    <li key={r.key} title={`${typeof r.label === 'string' ? `${r.label}: ` : ''}${r.text ?? r.value + unit}`} className="text-sm">
      <div className="mb-1 flex items-baseline justify-between gap-3"><span className="min-w-0 truncate">{r.label}</span><span className="shrink-0 text-soft"><span className="num text-ink">{r.text ?? `${r.value}${unit}`}</span>{r.note && <> {r.note}</>}</span></div>
      <div className="h-2.5 rounded-r bg-raised"><div className="h-full rounded-r bg-c1" style={{ width: `${Math.max(r.value > 0 ? 1.5 : 0, (r.value / top) * 100)}%` }} /></div>
    </li>))}</ul>
}
export const SOURCE_KIND: Record<string, string> = { officieel: 'Officiële bron', onafhankelijk: 'Onafhankelijke bron', gemeenschap: 'Community' }
export const CONTENT_KIND: Record<string, string> = { feit: 'Feit', mening: 'Mening', voorspelling: 'Voorspelling', gerucht: 'Gerucht, niet bevestigd', onderzoek: 'Onderzoek' }
export const MODEL_TABS: [string, string][] = [['/modellen', 'Catalogus'], ['/modellen/vergelijken', 'Vergelijken'], ['/modellen/advies', 'Wat moet ik gebruiken?'], ['/modellen/platformen', 'ChatGPT en concurrenten']]
export const NEWS_TABS: [string, string][] = [['/nieuws', 'Nieuws'], ['/nieuws/openai', 'ChatGPT en OpenAI'], ['/nieuws/radar', 'AI Radar'], ['/nieuws/kansen', 'AI Opportunities'], ['/nieuws/kennisgraaf', 'Kennisgraaf']]
export const ACADEMY_TABS: [string, string][] = [['/academy', 'Vandaag'], ['/academy/praktijk', 'Praktijk en uitdaging'], ['/academy/kennis', 'Mijn kennis']]
export const SETTING_TABS: [string, string][] = [['/instellingen', 'Interesses'], ['/instellingen/onderwerpen', 'Onderwerpen'], ['/instellingen/bronnen', 'Bronnen'], ['/instellingen/synchronisatie', 'Synchronisatie'], ['/instellingen/meldingen', 'Foutmeldingen']]
