import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { relevance } from '@/core/relevance'
import { aiConfig } from '@/server/ai'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { getEvent, loadPreferences, toSignals } from '@/server/queries'
import { Empty, Out, Page, Section, SOURCE_KIND } from '@/ui/base'
import { ExplainButton, ReadMarker, ReportButton } from '@/ui/client'
import { EventMeta, eventTitle, kindOf } from '@/ui/event'
import { day, moment, near } from '@/ui/format'

export default async function Event({ params }: PageProps<'/nieuws/[id]'>) {
  const { id } = await params, user = await requireUser()
  if (!z.uuid().safeParse(id).success) notFound()
  const e = await getEvent(id)
  if (!e) notFound()
  const read = (await q('select 1 from event_reads where user_id = $1 and event_id = $2', [user.id, id])).length > 0, x = { ...e, ...relevance(toSignals(e), await loadPreferences(user.id)), read }, c = e.card, before = e.follow_up_of ? await getEvent(e.follow_up_of) : null, ai = aiConfig()
  const main: [string, string][] = c ? [['Wat is er nieuw?', c.wat_nieuw], ['Waarom is dit belangrijk?', c.waarom_belangrijk], ['Wat kan ik hier praktisch mee?', c.praktisch]] : []
  const more: [string, string][] = c ? [['Wat is er gebeurd?', c.wat_gebeurd], ['Wat verandert hierdoor?', c.wat_verandert], ['Welke mogelijkheden ontstaan?', c.mogelijkheden], ['Wat betekent dit voor bedrijven?', c.voor_bedrijven], ['Wat zijn de beperkingen of risico’s?', c.risicos]] : []
  return <Page title={eventTitle(e)} intro={<Link className="link" href="/nieuws">Terug naar nieuws</Link>}>
    <div className="max-w-3xl"><p className="text-[15px] text-soft">{kindOf(x).name}, {near(e.published_at).toLowerCase()}</p>
      {before && <p className="mt-3 text-sm">Vervolg op: <Link className="link" href={`/nieuws/${before.id}`}>{eventTitle(before)}</Link></p>}
      {c ? <><p className="my-6 text-xl leading-normal sm:text-2xl sm:leading-snug">{e.summary_nl}</p>
        <div className="mb-8 rounded-3xl bg-accent p-6 text-accent-ink sm:p-8">{main.map(([t, v]) => <section key={t} className="mb-6 last:mb-0"><h2 className="mb-1.5 text-xl">{t}</h2><p className="whitespace-pre-line text-[17px] leading-normal">{v}</p></section>)}</div>
        {more.map(([t, v]) => <section key={t} className="mb-6"><h2 className="mb-1 text-xl">{t}</h2><p className="whitespace-pre-line text-soft">{v}</p></section>)}
        {c.stappen.length > 0 && <Section title="Zo gebruik je het"><ol className="panel list-decimal space-y-1 pl-9 text-sm">{c.stappen.map((s) => <li key={s}>{s}</li>)}</ol></Section>}<Section title="Praktijkvoorbeeld"><p className="text-soft">{c.voorbeeld}</p></Section><Section title="Beschikbaarheid"><p className="text-soft">{c.beschikbaarheid}</p></Section><p className="mb-6 text-xs text-soft">Vertaald en uitgelegd door AI ({e.ai_model}) op {moment(e.processed_at)}. Controleer belangrijke feiten in de bron.</p></>
        : <div className="my-6"><Empty title="Nog geen Nederlandse uitleg">{ai.ok ? <><p className="mb-3">Dit bericht viel buiten de dagelijkse selectie. Je kunt de uitleg nu laten maken.</p><ExplainButton id={id} /></> : <p>Stel {ai.missing.map((m) => <code key={m} className="num">{m} </code>)}in om uitleg te krijgen. Dit is de originele inleiding:</p>}</Empty>{e.articles[0]?.excerpt && <p lang="en" className="mt-4">{e.articles[0].excerpt}</p>}</div>}
      <Section title={e.articles.length > 1 ? `Bronnen (${e.articles.length})` : 'Bron'}><ul className="panel divide-y divide-line !py-1 text-sm">{e.articles.map((a) => <li key={a.id} className="py-3"><Out href={a.url}><span lang="en">{a.title}</span></Out><p className="mt-0.5 text-xs text-soft">{a.source} · {SOURCE_KIND[a.kind]}{a.primary && ', hoofdbron'} · {a.published ? day(a.published) : 'Datum niet vermeld'} · opgehaald {moment(a.fetched)}</p></li>)}</ul></Section>
      {(e.topics.length > 0 || e.models.length > 0) && <Section title="Hoort bij"><div className="flex flex-wrap gap-2">{e.topics.map((t) => <Link key={t.slug} className="chip !py-1.5 hover:text-ink" href={`/nieuws?onderwerp=${t.slug}`}>{t.name}</Link>)}{e.models.map((m) => <Link key={m.id} className="chip !py-1.5 text-ink hover:border-soft" href={`/modellen/${m.id}`}>{m.name}</Link>)}</div></Section>}
      <div className="mb-6"><EventMeta e={x} full /><p className="mt-2 text-[13px] text-soft">{[e.impact_reason && `Impact: ${e.impact_reason}`, x.reasons.length && `Relevantie: ${x.reasons.join(', ').toLowerCase()}`].filter(Boolean).join('. ')}</p></div>
      <div className="flex flex-wrap items-start gap-4"><ReadMarker id={id} read={read} /><ReportButton type="nieuws" id={id} /></div></div>
  </Page>
}
