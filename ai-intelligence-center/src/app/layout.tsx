import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = { title: { default: 'AI Intelligence Center', template: '%s · AI Intelligence Center' }, robots: { index: false }, appleWebApp: { capable: true, title: 'AI Center', statusBarStyle: 'black-translucent' } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#071d19' }

export default async function Root({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('thema')?.value === 'light' ? 'light' : 'dark'
  return <html lang="nl" data-theme={theme}><body>{children}</body></html>
}
