import { Trophy } from 'lucide-react'
import Link from 'next/link'
import { levelName } from '@/core/learning'
import { requireUser } from '@/server/auth'
import { assignments, challengeOf } from '@/server/learning'
import { ACADEMY_TABS, Page, Section } from '@/ui/base'
import { day } from '@/ui/format'

export const metadata = { title: 'Praktijk en uitdaging' }
export default async function Practice() {
  const user = await requireUser(), all = await assignments(user.id), c = challengeOf(all)
  return <Page title="Praktijk en uitdaging" intro="Denk eerst zelf na. Daarna wordt je aanpak beoordeeld alsof je aan een senior AI-architect presenteert." tabs={ACADEMY_TABS}>
    {c.item && <Section title="AI Expert Challenge" aside={`Nieuwe uitdaging op ${day(`${c.until}T12:00:00Z`)}`}><div className="panel border-accent/50"><Trophy className="mb-2 size-5 text-accent" aria-hidden /><h3 className="text-lg">{c.item.title}</h3><p className="my-2 text-soft">{c.item.brief}</p><Link className="btn-main mt-2" href={`/academy/praktijk/${c.item.id}`}>{c.item.done ? 'Bekijk of verbeter je aanpak' : 'Ga de uitdaging aan'}</Link></div></Section>}
    <Section title="Alle praktijkcases"><ul className="divide-y divide-line border-y border-line">{all.map((a) => <li key={a.id} className="flex items-center justify-between gap-4 py-3"><div><Link className="font-medium hover:underline" href={`/academy/praktijk/${a.id}`}>{a.title}</Link><p className="text-xs text-soft">{levelName(a.level)}</p></div><span className="num shrink-0 text-sm text-soft">{a.best === null ? 'Nog niet gedaan' : `${Math.round(a.best * 100)}/100`}</span></li>)}</ul></Section></Page>
}
