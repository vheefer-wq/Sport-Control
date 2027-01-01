import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { loadPreferences } from '@/server/queries'
import { Page, Section, SETTING_TABS } from '@/ui/base'
import { Switch } from '@/ui/client'
import { RemoveButton, TopicForm } from '@/ui/settings'

export const metadata = { title: 'Onderwerpen' }
const AREAS: [string, string][] = [['openai', 'ChatGPT en OpenAI'], ['modellen', 'Modelfamilies'], ['algemeen', 'Algemene onderwerpen'], ['focus', 'Focusgebieden']]
export default async function Topics() {
  const user = await requireUser(), [prefs, topics] = await Promise.all([loadPreferences(user.id), q<{ slug: string; name: string; area: string; keywords: string[]; user_id: string | null }>('select slug, name, area, keywords, user_id from news_topics where user_id is null or user_id = $1 order by name', [user.id])]), own = topics.filter((t) => t.user_id)
  const row = (t: (typeof topics)[number]) => <Switch key={t.slug} on={prefs.topics[t.slug] !== false} label={t.name} path="/api/prefs" body={{ kind: 'topic', id: t.slug }} />
  return <Page title="Onderwerpen" intro="Modelfamilies en ChatGPT-onderwerpen gaan voor algemene onderwerpen. Zet je Claude uit, dan zie je dat nieuws ook niet via Coding." tabs={SETTING_TABS}>
    <Section title="Eigen onderwerpen"><div className="panel"><TopicForm />{own.length > 0 && <ul className="mt-4 divide-y divide-line border-t border-line">{own.map((t) => <li key={t.slug} className="py-2">{row(t)}<p className="text-xs text-soft">Zoekt op: {t.keywords.join(', ')}</p><RemoveButton path="/api/topics" body={{ slug: t.slug }} label="Verwijder onderwerp" /></li>)}</ul>}</div></Section>
    <div className="gap-8 md:grid md:grid-cols-2">{AREAS.map(([a, n]) => <Section key={a} title={n}><div className="panel divide-y divide-line !py-1">{topics.filter((t) => t.area === a).map(row)}</div></Section>)}</div></Page>
}
