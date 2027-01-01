import Link from 'next/link'
import type { ReactNode } from 'react'
import { missingConfig, requireUser } from '@/server/auth'
import { eventsFor } from '@/server/queries'
import { LogoutButton, ThemeButton } from '@/ui/client'
import { MainNav } from '@/ui/nav'

export const dynamic = 'force-dynamic'
export default async function AppLayout({ children }: { children: ReactNode }) {
  const missing = missingConfig()
  if (missing.some((m) => m !== 'CRON_SECRET')) return <main className="mx-auto max-w-xl p-6 pt-16"><h1 className="mb-3 text-2xl">Nog niet ingesteld</h1><p className="mb-4 text-soft">De app is veilig afgesloten tot deze instellingen er zijn. Voeg ze toe in Vercel bij Settings, Environment Variables, en start daarna een nieuwe deployment.</p><ul className="panel num space-y-1 text-sm">{missing.map((m) => <li key={m}>{m}</li>)}</ul></main>
  const user = await requireUser()
  const unread = (await eventsFor(user.id, 3)).filter((e) => !e.read && !e.baseline && e.score >= 45).length
  return <div className="lg:grid lg:min-h-screen lg:grid-cols-[16.5rem_1fr]">
    <a href="#inhoud" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-panel focus:p-3">Naar de inhoud</a>
    <aside className="z-20 flex items-center justify-between gap-3 border-b border-line px-4 pb-2 pt-[calc(.5rem+env(safe-area-inset-top))] lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:border-b-0 lg:border-r lg:bg-panel lg:p-4">
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight lg:mb-4 lg:px-3"><img src="/icon.svg" alt="" className="size-6" />AI Intelligence Center</Link>
      <div className="lg:flex-1"><MainNav unread={unread} /></div><div className="flex gap-2"><ThemeButton />{!user.local && <LogoutButton />}</div>
    </aside><main id="inhoud" className="min-w-0">{children}</main></div>
}
