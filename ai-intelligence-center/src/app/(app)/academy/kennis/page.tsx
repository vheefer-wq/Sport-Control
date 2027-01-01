import { LEVELS, levelName } from '@/core/learning'
import { requireUser } from '@/server/auth'
import { learningOverview } from '@/server/learning'
import { ACADEMY_TABS, Bars, Empty, Out, Page, Section, Stat } from '@/ui/base'

export const metadata = { title: 'Mijn kennis' }
export default async function Knowledge() {
  const user = await requireUser(), l = await learningOverview(user.id)
  return <Page title="Mijn kennis" intro="De totaalscore telt alle onderwerpen mee. Onderwerpen zonder antwoorden tellen als nul." tabs={ACADEMY_TABS}>
    <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Kennisscore" value={l.score} note="van 100" /><Stat label="Niveau" value={<span className="text-base">{levelName(l.level)}</span>} /><Stat label="Goede antwoorden" value={`${l.correct}/${l.answered}`} /><Stat label="Leerreeks" value={l.streak} note={l.streak === 1 ? 'dag' : 'dagen'} /></div>
    <div className="gap-8 lg:grid lg:grid-cols-2"><Section title="Score per onderwerp"><div className="panel"><Bars max={100} rows={l.topics.map((t) => ({ key: t.slug, label: t.name, value: Math.round(t.score), note: t.answered ? levelName(t.level) : 'nog niet begonnen' }))} /></div></Section>
      <div><Section title="Nog te versterken">{l.behind.length ? <ul className="panel space-y-2 text-sm">{l.behind.map((t) => <li key={t.slug}><a className="link" href={`#${t.slug}`}>{t.name}</a> <span className="text-soft">{t.correct} van {t.answered} goed</span></li>)}</ul> : <Empty title={l.answered ? 'Geen onderwerp onder de 60' : 'Beantwoord eerst enkele vragen'} />}</Section>
        <Section title="Laatste leerdagen">{l.days.length ? <div className="panel"><Bars max={5} rows={l.days.slice(-7).reverse().map((d) => ({ key: d.day, label: d.day.split('-').reverse().join('-'), value: d.good, text: `${d.good}/${d.n}`, note: 'goed' }))} /></div> : <Empty title="Nog geen leerdagen" />}</Section><Section title="Zo werken de niveaus"><div className="panel text-sm text-soft"><p>{LEVELS.join(', ')}.</p><p className="mt-2">Drie goede antwoorden op rij op je eigen niveau, met een score van minstens 70, brengen je een niveau hoger. Een fout antwoord komt de volgende dag terug, een goed antwoord na 3, 7, 16, 35 en 90 dagen.</p></div></Section></div></div>
    <Section title="Lessen" id="lessen"><div className="space-y-2">{l.topics.map((t) => <details key={t.slug} id={t.slug} className="panel !py-2"><summary className="flex min-h-11 items-center font-medium">{t.name}</summary><div className="pb-2 text-sm"><p className="text-soft">{t.lesson.intro}</p><ul className="my-3 list-disc space-y-1 pl-5">{t.lesson.points.map((p) => <li key={p}>{p}</li>)}</ul><p className="text-soft">Voorbeeld: {t.lesson.example}</p><p className="mt-2"><Out href={t.lesson.source.url}>{t.lesson.source.title}</Out></p></div></details>)}</div></Section></Page>
}
