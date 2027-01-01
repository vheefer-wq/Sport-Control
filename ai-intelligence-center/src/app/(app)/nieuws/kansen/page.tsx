import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { getSettings, listModels } from '@/server/queries'
import { Empty, NEWS_TABS, Page } from '@/ui/base'
import { OpportunityCard, type OpportunityRow } from '@/ui/opportunity'

export const metadata = { title: 'AI Opportunities' }
export default async function Opportunities({ searchParams }: PageProps<'/nieuws/kansen'>) {
  const user = await requireUser(), focus = String((await searchParams).focus ?? ''), [all, settings, models, topics] = await Promise.all([q<OpportunityRow>(`select * from opportunities order by (origin = 'ai') desc, created_at desc, position limit 120`), getSettings(user.id), listModels(user.id), q<{ slug: string; name: string }>('select slug, name from news_topics where user_id is null')])
  const used = new Set(all.flatMap((o) => o.focus)), name = (s: string) => topics.find((t) => t.slug === s)?.name ?? s, score = (o: OpportunityRow) => o.focus.filter((f) => settings.focus.includes(f)).length
  const list = focus ? all.filter((o) => o.focus.includes(focus)) : [...all.filter((o) => o.origin === 'ai'), ...all.filter((o) => o.origin !== 'ai').sort((a, b) => score(b) - score(a))]
  return <Page title="AI Opportunities" intro="Toepassingen die je kunt bouwen. Je focusgebieden staan vooraan, met bewust ook andere ideeën ertussen." tabs={NEWS_TABS}>
    <div className="mb-5 flex flex-wrap gap-2">{['', ...used].map((f) => <Link key={f} href={f ? `?focus=${f}` : '/nieuws/kansen'} aria-current={focus === f ? 'true' : undefined} className={`btn !min-h-10 !px-3 ${focus === f ? 'border-accent' : 'text-soft'}`}>{f ? name(f) : 'Alle'}</Link>)}</div>
    {list.length ? <div className="grid gap-4">{list.map((o) => <OpportunityCard key={o.id} o={o} models={models} />)}</div> : <Empty title="Geen kansen in dit gebied" />}
  </Page>
}
