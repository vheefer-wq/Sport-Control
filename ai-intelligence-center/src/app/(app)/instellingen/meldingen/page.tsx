import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { q } from '@/server/db'
import { Empty, Page, SETTING_TABS } from '@/ui/base'
import { moment } from '@/ui/format'
import { ResolveButton } from '@/ui/settings'

export const metadata = { title: 'Foutmeldingen' }
export default async function Reports() {
  const user = await requireUser(), rows = await q<{ id: string; subject_type: string; subject_id: string; message: string; status: string; created_at: Date }>('select id::text, subject_type, subject_id, message, status, created_at from error_reports where user_id = $1 order by (status = \'open\') desc, id desc', [user.id])
  const href = (r: (typeof rows)[number]) => ({ model: `/modellen/${r.subject_id}`, nieuws: `/nieuws/${r.subject_id}`, platform: '/modellen/platformen', vraag: '/academy' })[r.subject_type] ?? '/'
  return <Page title="Foutmeldingen" intro="Onjuiste informatie die je zelf hebt gemeld." tabs={SETTING_TABS}>{rows.length ? <ul className="space-y-3">{rows.map((r) => <li key={r.id} className="panel text-sm"><p className="text-xs text-soft">{moment(r.created_at)} · {r.status}</p><p className="my-1">{r.message}</p><div className="flex flex-wrap items-center gap-4"><Link className="link" href={href(r)}>Bekijk {r.subject_type}</Link>{r.status === 'open' && <ResolveButton id={Number(r.id)} />}</div></li>)}</ul> : <Empty title="Geen meldingen" />}</Page>
}
