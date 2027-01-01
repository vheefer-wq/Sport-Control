import Link from 'next/link'
import { aiConfig } from '@/server/ai'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { eventsFor } from '@/server/queries'
import { trends } from '@/server/trends'
import { Bars, Empty, NEWS_TABS, Page, Section } from '@/ui/base'
import { day } from '@/ui/format'

export const metadata = { title: 'AI Radar' }
type T = ReturnType<typeof trends>['topics'][number]
const note = (t: T) => t.change === null ? 'trend nog onbekend' : `${t.label} (${t.before} ervoor)`
export default async function Radar() {
  const user = await requireUser(), t = trends(await eventsFor(user.id, 28)), ai = aiConfig(), [f] = await q<{ day: string; ai_model: string; content: { inleiding: string; verwachtingen: { stelling: string; onderbouwing: string; zekerheid: string; berichten: { id: string; titel: string }[] }[] } }>('select * from radar_forecasts order by day desc limit 1')
  const block = (title: string, list: T[], href: (x: T) => string) => <Section title={title}>{list.length ? <div className="panel"><Bars rows={list.slice(0, 10).map((x) => ({ key: x.id, label: <Link className="hover:underline" href={href(x)}>{x.name}</Link>, value: x.week, note: note(x) }))} /></div> : <Empty title="Nog geen gegevens" />}</Section>
  return <Page title="AI Radar" intro={`Aantal gebeurtenissen per onderwerp in de laatste zeven dagen (${t.total} in totaal), met tussen haakjes het aantal in de drie weken ervoor. Dit meet aandacht in jouw bronnen, niet kwaliteit. De trend is pas betrouwbaar na vier weken verzamelen.`} tabs={NEWS_TABS}>
    <div className="gap-8 lg:grid lg:grid-cols-2">{block('Welke technologieën groeien?', t.topics, (x) => `/nieuws?onderwerp=${x.id}`)}<div>{block('Welke bedrijven zijn het meest in het nieuws?', t.providers, (x) => `/modellen?aanbieder=${x.id}`)}{block('Meest besproken modellen', t.models, (x) => `/modellen/${x.id}`)}</div></div>
    <Section title="Wat wordt mogelijk over zes maanden?" aside={f && day(f.day)}>{f ? <div className="panel"><p className="chip mb-3 border-warn text-warn">Voorspelling, geen feit</p><p className="mb-4">{f.content.inleiding}</p><ol className="space-y-4">{f.content.verwachtingen.map((v) => <li key={v.stelling}><h3 className="text-[15px]">{v.stelling}</h3><p className="text-sm text-soft">{v.onderbouwing}</p><p className="mt-1 text-xs text-soft">Zekerheid: {v.zekerheid}. Gebaseerd op: {v.berichten.map((b, i) => <span key={b.id}>{i > 0 && ', '}<Link className="link" href={`/nieuws/${b.id}`}>{b.titel}</Link></span>)}</p></li>)}</ol><p className="mt-4 text-xs text-soft">Gemaakt door {f.ai_model}, elke week opnieuw.</p></div> : <Empty title="Nog geen vooruitblik">{ai.ok ? 'Die verschijnt zodra er minstens tien berichten zijn uitgelegd.' : <>Hiervoor is <code className="num">AI_API_KEY</code> nodig.</>}</Empty>}</Section>
  </Page>
}
