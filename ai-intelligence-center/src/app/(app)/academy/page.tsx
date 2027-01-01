import Link from 'next/link'
import { aiConfig } from '@/server/ai'
import { requireUser } from '@/server/auth'
import { dailyQuiz, hideAnswer, learningOverview, revealed } from '@/server/learning'
import { ACADEMY_TABS, Page, Section } from '@/ui/base'
import { Quiz } from '@/ui/quiz'
import { q } from '@/server/db'

export const metadata = { title: 'AI Academy' }
export default async function Academy() {
  const user = await requireUser(), quiz = await dailyQuiz(user.id), learn = await learningOverview(user.id), [b] = await q<{ lesson_slug: string }>('select lesson_slug from daily_briefings where user_id = $1 and day = $2', [user.id, quiz.day]), lesson = learn.topics.find((t) => t.slug === b?.lesson_slug) ?? learn.topics[0]!
  return <Page title="AI Academy" intro={`Vijf vragen per dag, op jouw niveau. ${learn.due ? `${learn.due} ${learn.due === 1 ? 'vraag staat' : 'vragen staan'} klaar om te herhalen.` : ''}`} tabs={ACADEMY_TABS}>
    <div className="gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem]"><Section title="Kennisvragen van vandaag"><Quiz aiReady={aiConfig().ok} questions={quiz.questions.map(hideAnswer)} initial={Object.fromEntries(quiz.answers.map((a) => [a.question_id, revealed(quiz.questions.find((x) => x.id === a.question_id)!, a)]))} /></Section>
      <Section title="Technologie van vandaag"><div className="panel text-sm"><h3 className="text-base">{lesson.name}</h3><p className="mt-2 text-soft">{lesson.lesson.intro}</p><ul className="my-3 list-disc space-y-1 pl-5">{lesson.lesson.points.map((p) => <li key={p}>{p}</li>)}</ul><p className="text-soft">Voorbeeld: {lesson.lesson.example}</p><p className="mt-3"><Link className="link" href="/academy/kennis#lessen">Alle lessen</Link></p></div></Section></div></Page>
}
