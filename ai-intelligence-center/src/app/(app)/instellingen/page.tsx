import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { getSettings, loadPreferences } from '@/server/queries'
import { Page, Section, SETTING_TABS } from '@/ui/base'
import { ModelActions, Switch } from '@/ui/client'
import { SettingsForm } from '@/ui/settings'

export const metadata = { title: 'Instellingen & interesses' }
export default async function Settings() {
  const user = await requireUser(), [s, prefs, providers, topics, models] = await Promise.all([getSettings(user.id), loadPreferences(user.id), q<{ id: string; name: string; n: number; is_seed: boolean }>('select p.id, p.name, p.is_seed, count(m.id)::int n from providers p left join ai_models m on m.provider_id = p.id group by p.id order by p.is_seed desc, n desc, p.name'),
    q<{ slug: string; name: string }>(`select slug, name from news_topics where scope = 'algemeen' and user_id is null order by (area = 'focus') desc, name`), q<{ id: string; name: string; follow: string | null; favorite: boolean; later: boolean }>('select m.id, m.name, u.follow, u.favorite, u.later from user_model_preferences u join ai_models m on m.id = u.model_id where u.user_id = $1 and (u.follow is not null or u.favorite or u.later) order by m.name', [user.id])])
  const row = (p: (typeof providers)[number]) => <Switch key={p.id} on={prefs.providers[p.id] !== false} label={p.name} note={`${p.n} modellen`} path="/api/prefs" body={{ kind: 'provider', id: p.id }} />, others = providers.filter((p) => !p.is_seed)
  return <Page title="Instellingen & interesses" tabs={SETTING_TABS}><div className="gap-8 lg:grid lg:grid-cols-2"><div><Section title="Voorkeuren"><SettingsForm settings={{ news_per_day: s.news_per_day, difficulty: s.difficulty, level: s.level, minutes_per_day: s.minutes_per_day, focus: s.focus }} topics={topics} /></Section>
      <Section title="Mijn modellen" aside={<Link className="link" href="/modellen">Meer toevoegen</Link>}><div className="panel text-sm">{models.length ? <ul className="space-y-4">{models.map((m) => <li key={m.id}><Link className="mb-1.5 inline-block font-medium hover:underline" href={`/modellen/${m.id}`}>{m.name}</Link><ModelActions compact {...m} /></li>)}</ul> : <p className="text-soft">Je volgt nog geen modellen apart.</p>}</div></Section></div>
    <Section title="Aanbieders die ik volg"><div className="panel divide-y divide-line !py-1">{providers.filter((p) => p.is_seed).map(row)}</div>{others.length > 0 && <details className="panel mt-3 !py-2"><summary className="flex min-h-11 items-center font-medium">Automatisch ontdekt ({others.length})</summary><div className="divide-y divide-line">{others.map(row)}</div></details>}<p className="mt-2 text-xs text-soft">Uit betekent: geen nieuws over deze aanbieder. Modellen en geschiedenis blijven bewaard.</p></Section></div></Page>
}
