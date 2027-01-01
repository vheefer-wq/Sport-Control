import { Check, CircleAlert, Minus } from 'lucide-react'
import { aiConfig } from '@/server/ai'
import { isLocal, missingConfig, requireUser } from '@/server/auth'
import { lastSuccess, lastSync, TIMEZONE } from '@/server/queries'
import { Empty, Page, Section, SETTING_TABS } from '@/ui/base'
import { SyncButton } from '@/ui/client'
import { moment } from '@/ui/format'

export const metadata = { title: 'Synchronisatie' }
export default async function Sync() {
  await requireUser()
  const [runs, success] = await Promise.all([lastSync(), lastSuccess()]), ai = aiConfig(), last = runs[0], missing = missingConfig()
  const config: [string, string, boolean, string][] = [['Dagelijks automatisch', 'CRON_SECRET', !isLocal() && !missing.includes('CRON_SECRET'), isLocal() ? 'Werkt alleen online' : 'Verplicht'], ['Nederlandse uitleg, vragen en beoordeling', 'AI_API_KEY', ai.ok, ai.ok ? ai.model : 'Aanbevolen'], ['Benchmarks en snelheid', 'ARTIFICIAL_ANALYSIS_API_KEY', !!process.env.ARTIFICIAL_ANALYSIS_API_KEY, 'Optioneel'], ['Zoeken bij eigen onderwerpen', 'BRAVE_SEARCH_API_KEY', !!process.env.BRAVE_SEARCH_API_KEY, 'Optioneel']]
  return <Page title="Synchronisatie" intro={`Elke dag vanaf ${process.env.SYNC_HOUR || 6}:00 uur (${TIMEZONE}). Laatste geslaagde keer: ${moment(success)}.`} tabs={SETTING_TABS} action={<SyncButton running={last?.status === 'bezig'} />}>
    <div className="gap-8 lg:grid lg:grid-cols-2"><Section title="Laatste synchronisatie" aside={last && `${moment(last.started_at)}, ${last.status}`}>{last ? <div className="panel"><ol className="space-y-3 text-sm">{last.steps.map((s) => <li key={s.name} className="flex gap-3">{s.status === 'gelukt' ? <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden /> : s.status === 'overgeslagen' ? <Minus className="mt-0.5 size-4 shrink-0 text-soft" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />}<div><p>{s.name}{s.status !== 'gelukt' && <span className="text-soft"> ({s.status})</span>}</p><p className="text-soft">{s.summary}</p></div></li>)}</ol></div> : <Empty title="Nog niet gesynchroniseerd" />}</Section>
      <div>{last && last.errors.length > 0 && <Section title={`Fouten (${last.errors.length})`}><ul className="panel space-y-2 text-sm [overflow-wrap:anywhere]">{last.errors.map((e, i) => <li key={i}>{e}</li>)}</ul></Section>}<Section title="Configuratie"><dl className="panel divide-y divide-line !py-1 text-sm">{config.map(([n, k, ok, note]) => <div key={k} className="flex items-center justify-between gap-4 py-2.5"><dt>{n}<span className="num block text-xs text-soft">{k}</span></dt><dd className={`text-right ${ok ? 'text-good' : 'text-soft'}`}>{ok ? 'Ingesteld' : 'Ontbreekt'}<span className="block text-xs text-soft">{note}</span></dd></div>)}</dl></Section>
        <Section title="Eerder"><ul className="panel space-y-1.5 text-sm">{runs.slice(1).map((r) => <li key={r.id} className="flex justify-between gap-3"><span>{moment(r.started_at)}</span><span className="text-soft">{r.trigger}, {r.status}</span></li>)}{runs.length < 2 && <li className="text-soft">Geen eerdere synchronisaties.</li>}</ul></Section></div></div></Page>
}
