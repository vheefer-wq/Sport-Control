import Link from 'next/link'
import { notFound } from 'next/navigation'
import { levelName } from '@/core/learning'
import { aiConfig } from '@/server/ai'
import { requireUser } from '@/server/auth'
import { assignments, submissions } from '@/server/learning'
import { Out, Page, Section } from '@/ui/base'
import { moment } from '@/ui/format'
import { AssignmentForm } from '@/ui/quiz'

export default async function Assignment({ params }: PageProps<'/academy/praktijk/[id]'>) {
  const { id } = await params, user = await requireUser(), a = (await assignments(user.id)).find((x) => x.id === id)
  if (!a) notFound()
  const old = await submissions(user.id, id)
  return <Page title={a.title} intro={<><Link className="link" href="/academy/praktijk">Terug naar praktijk</Link> · {levelName(a.level)}</>}><div className="max-w-3xl"><p className="mb-4 text-lg leading-relaxed">{a.brief}</p><ul className="mb-6 list-disc space-y-1 pl-5">{a.questions.map((x) => <li key={x}>{x}</li>)}</ul><AssignmentForm id={id} aiReady={aiConfig().ok} />
    {old.length > 0 && <Section title="Eerdere inzendingen"><ul className="space-y-2">{old.map((s) => <li key={s.id}><details className="panel !py-2 text-sm"><summary className="flex min-h-11 items-center justify-between"><span>{moment(s.created_at)}</span><span className="num">{Math.round((s.score ?? 0) * 100)}/100{s.graded_by === 'zelf' && ' (zelf)'}</span></summary><p className="whitespace-pre-line text-soft">{s.answer}</p>{s.feedback && <p className="my-2 border-t border-line pt-2">{s.feedback.oordeel}</p>}</details></li>)}</ul></Section>}{a.source_url && <p className="text-sm text-soft">Achtergrond: <Out href={a.source_url}>{a.source_title}</Out></p>}</div></Page>
}
