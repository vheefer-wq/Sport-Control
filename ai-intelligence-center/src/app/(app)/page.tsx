import Link from 'next/link'
import { varied } from '@/core/relevance'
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
import { EventItem, Lead } from '@/ui/event'
import { moment, usd } from '@/ui/format'
import { OpportunityCard, type OpportunityRow } from '@/ui/opportunity'

const MAKERS = ['openai', 'anthropic', 'google', 'xai', 'mistral', 'deepseek', 'alibaba', 'meta']
export default async function Dashboard() {
  const user = await requireUser(), now = new Date(), day = localDay(now, TIMEZONE)
  const [models, events, settings, runs, success, learn, quiz] = await Promise.all([listModels(user.id), eventsFor(user.id, 28), getSettings(user.id), lastSync(), lastSuccess(), learningOverview(user.id), dailyQuiz(user.id)])
  let [brief] = await q<{ event_ids: string[]; opportunity_id: string | null; lesson_slug: string | null }>('select * from daily_briefings where user_id = $1 and day = $2', [user.id, day])
  if (!brief) { await buildBriefing(user.id, day, now); [brief] = await q('select * from daily_briefings where user_id = $1 and day = $2', [user.id, day]) }
  const list = varied(brief!.event_ids.flatMap((id) => events.find((e) => e.id === id) ?? []), (e) => e.provider_id, 5)
  const fresh = events.filter((e) => !e.baseline), today = fresh.filter((e) => localDay(e.published_at ?? e.first_seen_at, TIMEZONE) === day)
  const unread = fresh.filter((e) => !e.read && e.impact === 'hoog' && (e.published_at ?? e.first_seen_at).getTime() > now.getTime() - 7 * 86_400_000)
  const [opp] = await q<OpportunityRow>('select * from opportunities where id = $1', [brief!.opportunity_id]), lesson = learn.topics.find((t) => t.slug === brief!.lesson_slug), t = trends(events)
  const ai = aiConfig(), answered = quiz.answers.length, followed = models.filter((m) => m.follow === 'volgen').length, favs = models.filter((m) => m.favorite).length
  const topicNames = new Map((await q<{ slug: string; name: string }>('select slug, name from news_topics')).map((x) => [x.slug, x.name]))
  const right = quiz.answers.filter((a) => a.correct).length
  const [lead, ...rest] = list, problems = runs[0]?.errors.length ?? 0
  // Per aanbieder het nieuwste algemene model van de laatste twee maanden; de prijs van de uitvoer maakt ze vergelijkbaar.
  const since = localDay(new Date(now.getTime() - 60 * 86_400_000), TIMEZONE), newest = new Map<string, (typeof models)[number]>()
  const newer = (a: (typeof models)[number], b?: (typeof models)[number]) => !b || a.release_date! > b.release_date! || (a.release_date === b.release_date && a.output_usd! > b.output_usd!)
  for (const m of models) if (MAKERS.includes(m.provider_id) && m.status === 'actief' && m.output_usd !== null && m.output_usd > 0 && m.input_usd !== null && (m.release_date ?? '') >= since && m.release_date!.length === 10 && m.follow !== 'niet_volgen' && !/health|cyber|legal|audio|image|live|embed|fast|speed/i.test(m.name) && newer(m, newest.get(m.provider_id))) newest.set(m.provider_id, m)
  const top = [...newest.values()].sort((a, b) => b.output_usd! - a.output_usd!)
  const date = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TIMEZONE }).format(now)
  return <Page title="Vandaag in AI" intro={date[0]!.toUpperCase() + date.slice(1)} action={<SyncButton running={runs[0]?.status === 'bezig'} />}>
    {missingConfig().includes('CRON_SECRET') && <Notice>De dagelijkse synchronisatie draait pas als <code className="num">CRON_SECRET</code> is ingesteld.</Notice>}
    {lead ? <div className="mb-10 gap-8 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"><Lead e={lead} />
      <section className="mt-8 lg:mt-0"><h2 className="text-[1.375rem]">Ook belangrijk</h2><ul className="divide-y divide-line">{rest.slice(0, 4).map((e) => <EventItem key={e.id} e={e} lines={1} />)}</ul><Link href="/nieuws" className="btn mt-2 w-full">Al het nieuws</Link></section></div>
      : <div className="mb-10"><Empty title="Nog geen nieuws">{success ? 'Er is niets gevonden dat bij je filters past.' : 'Tik op Nu synchroniseren om de eerste keer bronnen op te halen.'}</Empty></div>}
    <div className="gap-8 lg:grid lg:grid-cols-2">
      {top.length > 1 && <Section title="Nieuwste modellen" aside={<Link className="link" href="/modellen/vergelijken">Vergelijken</Link>}><div className="panel"><p className="mb-4 text-[15px] text-soft">Prijs per miljoen uitvoertokens. Korter is goedkoper.</p><Bars rows={top.map((m) => ({ key: m.id, label: <Link className="font-semibold hover:underline" href={`/modellen/${m.id}`}>{m.name}</Link>, value: m.output_usd!, text: usd(m.output_usd) }))} /></div></Section>}
      <Section title="Jouw leermoment" aside={`${settings.minutes_per_day} minuten`}><div className="panel"><p className="font-head text-[1.375rem] font-bold leading-tight">{lesson ? <Link className="hover:underline" href={`/academy/kennis#${lesson.slug}`}>{lesson.name}</Link> : 'Vragen van vandaag'}</p>
          <div className="my-4 flex gap-1.5" role="img" aria-label={`${answered} van ${quiz.questions.length} vragen beantwoord`}>{quiz.questions.map((x, i) => <i key={x.id} className={`h-2.5 flex-1 rounded ${i < answered ? 'bg-accent' : 'bg-raised'}`} />)}</div>
          <p className="mb-4 text-[15px] text-soft">{answered ? `${answered} van ${quiz.questions.length} beantwoord, ${right} goed` : `${quiz.questions.length} korte vragen`}. Niveau {levelName(learn.level)}, kennisscore {learn.score} van 100{learn.streak > 0 && `, ${learn.streak} ${learn.streak === 1 ? 'dag' : 'dagen'} op rij`}.</p>
          <Link href="/academy" className="btn-main w-full">{answered >= quiz.questions.length && answered ? 'Antwoorden bekijken' : answered ? 'Ga verder' : 'Start de vragen'}</Link><p className="mt-3 text-[15px]"><Link className="link" href="/academy/praktijk">Uitdaging van deze week</Link></p></div></Section>
    </div>
    {opp && <Section title="Kans van vandaag" aside={<Link className="link" href="/nieuws/kansen">Alle kansen</Link>}><OpportunityCard o={opp} models={models} /></Section>}
    {rest.length > 4 && <Section title="Ook in je briefing" aside={`${rest.length - 4} berichten`}><ul className="divide-y divide-line">{rest.slice(4).map((e) => <EventItem key={e.id} e={e} lines={1} />)}</ul></Section>}
    <Section title="In cijfers"><div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Stat label="Modellen gevolgd" value={followed} note={`${favs} favoriet, ${models.length} in totaal`} href="/modellen" /><Stat label="Nieuwe modellen deze week" value={models.filter((m) => m.is_new).length} href="/modellen?toon=nieuw" /><Stat label="Nieuws van vandaag" value={today.length} href="/nieuws" /><Stat label="Belangrijk en ongelezen" value={unread.length} href="/nieuws?toon=ongelezen&impact=hoog" /></div></Section>
    {t.topics.length > 0 && <Section title="Waar gaat het deze week over?" aside={<Link className="link" href="/nieuws/radar">AI Radar</Link>}><div className="panel"><Bars rows={[...t.topics].sort((a, b) => b.week - a.week).slice(0, 5).map((x) => ({ key: x.id, label: x.name, value: x.week, note: x.change === null ? 'berichten' : `berichten, ${x.label}` }))} /></div></Section>}
    <footer className="space-y-1 border-t border-line pt-5 text-[15px] text-soft"><p>Bijgewerkt: {moment(success)}. {problems > 0 && <Link className="link" href="/instellingen/synchronisatie">{problems} {problems === 1 ? 'bron of stap mislukte' : 'bronnen of stappen mislukten'}</Link>}</p>
      <p>Jouw interesses: {settings.focus.map((f) => topicNames.get(f) ?? f).join(', ') || 'nog niet gekozen'}. <Link className="link" href="/instellingen">Aanpassen</Link></p>
      {!ai.ok && <p>Automatische Nederlandse samenvattingen staan uit. Stel {ai.missing.map((m) => <code key={m} className="num">{m} </code>)}in.</p>}</footer>
  </Page>
}
