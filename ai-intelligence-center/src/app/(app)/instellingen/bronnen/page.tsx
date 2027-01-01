import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { loadPreferences } from '@/server/queries'
import { Out, Page, Section, SETTING_TABS, SOURCE_KIND } from '@/ui/base'
import { Switch } from '@/ui/client'
import { moment } from '@/ui/format'
import { RemoveButton, SourceForm } from '@/ui/settings'

export const metadata = { title: 'Bronnen' }
export default async function Sources() {
  const user = await requireUser(), [prefs, sources] = await Promise.all([loadPreferences(user.id), q<{ id: string; name: string; homepage: string; kind: string; added_by: string | null; last_success_at: Date | null; last_error: string | null; n: number }>('select s.*, (select count(*)::int from news_articles a where a.source_id = s.id) n from news_sources s where s.active and (s.added_by is null or s.added_by = $1) order by s.name', [user.id])])
  const block = (title: string, list: typeof sources) => list.length > 0 && <Section title={title}><ul className="panel divide-y divide-line !py-1">{list.map((s) => <li key={s.id} className="py-1"><Switch on={prefs.sources[s.id] !== false} label={s.name} note={`${s.n} berichten. Laatst gelezen: ${moment(s.last_success_at)}`} path="/api/prefs" body={{ kind: 'source', id: s.id }} />{s.last_error && <p className="text-xs text-warn">{s.last_error}</p>}<p className="flex flex-wrap items-center gap-x-4 pb-1 text-xs"><Out href={s.homepage}>{new URL(s.homepage).host}</Out>{s.added_by && <RemoveButton path="/api/sources" body={{ id: s.id }} label="Verwijder bron" />}</p></li>)}</ul></Section>
  return <Page title="Bronnen" intro="Een bron die uitstaat, telt niet meer mee. Heeft een andere bron hetzelfde nieuws, dan blijft het zichtbaar." tabs={SETTING_TABS}><Section title="Bron toevoegen"><div className="panel"><SourceForm /></div></Section><div className="gap-8 lg:grid lg:grid-cols-2"><div>{block(SOURCE_KIND.officieel!.replace('bron', 'bronnen'), sources.filter((s) => s.kind === 'officieel' && !s.added_by))}</div><div>{block('Onafhankelijke bronnen', sources.filter((s) => s.kind !== 'officieel' && !s.added_by))}{block('Eigen bronnen en zoekopdrachten', sources.filter((s) => s.added_by))}</div></div></Page>
}
