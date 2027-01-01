import { redirect } from 'next/navigation'
import { currentUser, missingConfig } from '@/server/auth'
import { LoginForm } from '@/ui/login'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Inloggen' }
export default async function Login() {
  if (!missingConfig().some((m) => m !== 'CRON_SECRET') && await currentUser()) redirect('/')
  return <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center p-6"><h1 className="mb-1 text-2xl">AI Intelligence Center</h1><p className="mb-6 text-sm text-soft">Log in om verder te gaan.</p><LoginForm /></main>
}
