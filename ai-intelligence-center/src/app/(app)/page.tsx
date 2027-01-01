import Link from 'next/link'
import { localDay } from '@/core/time'
import { levelName } from '@/core/learning'
import { aiConfig } from '@/server/ai'
import { missingConfig, requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { dailyQuiz, learningOverview } from '@/server/learning'
import { eventsFor, getSettings, lastSuccess, lastSync, listModels, TIMEZONE } from '@/server/queries'
import { buildBriefing } from '@/server/sync/daily'
import { trends } from '@/server/trends'
import { Bars, Empty, Notice, Page, Section, Stat } from '@/ui/base'
import { SyncButton } from '@/ui/client'
import { BriefItem } from '@/ui/event'
import { moment } from '@/ui/format'
import { OpportunityCard, type OpportunityRow } from '@/ui/opportunity'

export default async function Dashboard() {
  const user = await requireUser(), now = new Date(), day = localDay(now, TIMEZONE)
  const [models, events, settings, runs, success, learn, quiz] = await Promise.all([listModels(user.id), eventsFor(user.id, 28), getSettings(user.id), lastSync(), lastSuccess(), learningOverview(user.id), dailyQuiz(user.id)])
  let [brief] = await q<{ event_ids: string[]; opportunity_id: string | null; lesson_slug: string | null }>('select * from daily_briefings where user_id = $1 and day = $2', [user.id, day])
  if (!brief) { await buildBriefing(user.id, day, now); [brief] = await q('select * from daily_briefings where user_id = $1 and day = $2', [user.id, day]) }
  const list = brief!.event_ids.flatMap((id) => events.find((e) => e.id === id) ?? [])
  const fresh = events.filter((e) => !e.baseline), today = fresh.filter((e) => localDay(e.published_at ?? e.first_seen_at, TIMEZONE) === day)
  const unread = fresh.filter((e) => !e.read && e.impact === 'hoog' && (e.published_at ?? e.first_seen_at).getTime() > now.getTime() - 7 * 86_400_000)
  const [opp] = await q<OpportunityRow>('select * from opportunities where id = $1', [brief!.opportunity_id]), lesson = learn.topics.find((t) => t.slug === brief!.lesson_slug), t = trends(events)
  const ai = aiConfig(), answered = quiz.answers.length, followed = models.filter((m) => m.follow === 'volgen').length, favs = models.filter((m) => m.favorite).length
  const topicNames = new Map((await q<{ slug: string; name: string }>('select slug, name from news_topics')).map((x) => [x.slug, x.name]))
  const right = quiz.answers.filter((a) => a.correct).length
  return <Page title="Mijn AI-overzicht" intro={`Laatste geslaagde synchronisatie: ${moment(success)}`} action={<SyncButton running={runs[0]?.status === 'bezig'} />}>
    {!ai.ok && <Notice>Nederlandse samenvattingen staan nog uit. Stel {ai.missing.map((m) => <code key={m} className="num">{m} </code>)}in. Tot dan zie je het originele Engelse bericht, met de bron.</Notice>}
    {missingConfig().includes('CRON_SECRET') && <Notice>De dagelijkse synchronisatie draait pas als <code className="num">CRON_SECRET</code> is ingesteld.</Notice>}
    {runs[0] && runs[0].errors.length > 0 && <Notice>De laatste synchronisatie had {runs[0].errors.length} {runs[0].errors.length === 1 ? 'fout' : 'fouten'}. <Link className="link" href="/instellingen/synchronisatie">Bekijk de details</Link></Notice>}
    <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
      <Stat label="Modellen in de database" value={models.length} href="/modellen" /><Stat label="Nieuw deze week" value={models.filter((m) => m.is_new).length} href="/modellen?toon=nieuw" /><Stat label="Ontwikkelingen vandaag" value={today.length} href="/nieuws" /><Stat label="Belangrijk en ongelezen" value={unread.length} href="/nieuws?toon=ongelezen&impact=hoog" />
    </div>
    <div className="gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div><Section title="Daily AI Briefing" aside={list.length ? `${list.filter((e) => !e.read).length} ongelezen` : undefined}>{list.length ? <ol className="space-y-3">{list.map((e, i) => <BriefItem key={e.id} e={e} n={i + 1} />)}</ol> : <Empty title="Nog geen nieuws van de laatste dagen">{success ? 'Er is niets gevonden dat bij je filters past.' : 'Tik op Nu synchroniseren om de eerste keer bronnen op te halen.'}</Empty>}</Section>
        {opp && <Section title="Today’s AI Opportunity" aside={<Link className="link" href="/nieuws/kansen">Alle kansen</Link>}><OpportunityCard o={opp} models={models} open /></Section>}</div>
      <div><Section title="Mijn dagelijkse leerdoel" aside={`${settings.minutes_per_day} min`}><div className="panel space-y-4 text-sm">
          {lesson && <div><p className="text-xs text-soft">Technologie van vandaag</p><p className="font-medium"><Link className="link" href={`/academy/kennis#${lesson.slug}`}>{lesson.name}</Link></p></div>}
          <div><p className="text-xs text-soft">Kennisvragen</p><p><span className="num font-semibold">{Math.min(answered, 3)}/3</span> beantwoord{answered > 0 && `, ${right} van ${answered} goed`}</p></div>
          <div><p className="text-xs text-soft">Praktische opdracht</p><p><Link className="link" href="/academy/praktijk">Uitdaging van deze week</Link></p></div>
          <Link href="/academy" className="btn-main w-full">{answered >= quiz.questions.length && answered ? 'Antwoorden bekijken' : answered ? 'Ga verder' : 'Start de vragen'}</Link></div></Section>
        <Section title="Mijn kennis"><div className="grid grid-cols-2 gap-3"><Stat label="Kennisscore" value={learn.score} note="van 100" href="/academy/kennis" /><Stat label="Niveau" value={<span className="text-base">{levelName(learn.level)}</span>} note={`Reeks: ${learn.streak} ${learn.streak === 1 ? 'dag' : 'dagen'}`} href="/academy/kennis" /></div></Section>
        <Section title="Snelst in beweging" aside={<Link className="link" href="/nieuws/radar">Radar</Link>}>{t.topics.length ? <div className="panel"><Bars rows={[...t.topics].sort((a, b) => (b.change ?? -9) - (a.change ?? -9) || b.week - a.week).slice(0, 5).map((x) => ({ key: x.id, label: x.name, value: x.week, note: x.change === null ? 'deze week' : `${x.change > 0 ? '+' : ''}${Math.round(x.change * 100)}%` }))} /></div> : <Empty title="Nog te weinig gegevens" />}</Section>
        <Section title="Mijn interesses" aside={<Link className="link" href="/instellingen">Aanpassen</Link>}><div className="panel text-sm"><p>{followed} modellen gevolgd, {favs} favoriet</p><div className="mt-2 flex flex-wrap gap-1.5">{settings.focus.map((f) => <span key={f} className="chip">{topicNames.get(f) ?? f}</span>)}</div></div></Section></div>
    </div></Page>
}
