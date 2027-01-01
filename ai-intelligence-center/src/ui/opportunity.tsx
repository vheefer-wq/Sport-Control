import Link from 'next/link'
import { advise, type Task } from '@/core/advice'
import type { ModelRow } from '@/server/queries'
import { toAdvice } from '@/server/view'
import type { OpportunityContent } from '@/seed/opportunities'
import { Out } from './base'

export interface OpportunityRow { id: string; title: string; content: OpportunityContent & { tasks: Task[] }; focus: string[]; difficulty: string; origin: string; event_id: string | null; source_title: string; source_url: string; created_at: Date }
export function OpportunityCard({ o, models, open }: { o: OpportunityRow; models: ModelRow[]; open?: boolean }) {
  const c = o.content, usable = models.filter((m) => m.follow !== 'niet_volgen').map(toAdvice)
  const top = [...new Map((c.tasks.length ? c.tasks : ['chat' as Task]).flatMap((t) => advise(usable, { tasks: [t], priority: 'kosten', openOnly: false }).slice(0, 2)).map((a) => [a.model.id, a.model])).values()].slice(0, 4)
  const rows: [string, React.ReactNode][] = [['Welke technologie zit erachter?', c.technology], ['Welk probleem lost het op?', c.problem], ['Wat kan ik ermee automatiseren?', c.automates], ['Wat is de zakelijke meerwaarde?', c.value], ['Wat zijn de kosten?', c.costs], ['Praktijkvoorbeeld', c.example],
    ['Welke modellen zijn geschikt?', <>{c.modelNeeds}{top.length > 0 && <span className="mt-1.5 flex flex-wrap gap-1.5">{top.map((m) => <Link key={m.id} href={`/modellen/${m.id}`} className="chip hover:text-ink">{m.name}</Link>)}</span>}{top.length > 0 && <span className="mt-1 block text-xs">Automatisch gekozen uit de catalogus op prijs en mogelijkheden.</span>}</>]]
  return <article className="panel" id={o.id}><div className="mb-2 flex flex-wrap gap-1.5"><span className="chip">Moeilijkheid: {o.difficulty}</span><span className="chip">{o.origin === 'ai' ? 'Uit het nieuws, door AI uitgewerkt' : 'Basisbibliotheek'}</span></div><h3 className="text-lg">{o.title}</h3><p className="mt-1 text-soft">{c.what}</p>
    <details className="mt-2 text-sm" open={open}><summary className="inline-flex min-h-11 items-center font-medium text-accent">Uitwerking</summary><dl className="grid gap-4 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-soft">{v}</dd></div>)}</dl>
      <h4 className="mb-1 mt-4 font-medium">Zo pak je het aan</h4><ol className="list-decimal space-y-1 pl-5 text-soft">{c.how.map((s) => <li key={s}>{s}</li>)}</ol><p className="mt-4 text-xs text-soft">{o.event_id ? <Link className="link" href={`/nieuws/${o.event_id}`}>Aanleiding in het nieuws</Link> : 'Meer lezen'}: <Out href={o.source_url}>{o.source_title}</Out></p></details></article>
}
