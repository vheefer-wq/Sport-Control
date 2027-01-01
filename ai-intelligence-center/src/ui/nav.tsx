'use client'
import { BookOpen, Cpu, LayoutDashboard, Newspaper, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const ITEMS = [['/', 'Dashboard', LayoutDashboard, 'Dashboard'], ['/modellen', 'AI-modellen', Cpu, 'Modellen'], ['/nieuws', 'Nieuws & Intelligence', Newspaper, 'Nieuws'], ['/academy', 'AI Academy', BookOpen, 'Academy'], ['/instellingen', 'Instellingen & interesses', SlidersHorizontal, 'Instellingen']] as const

export function MainNav({ unread }: { unread: number }) {
  const path = usePathname(), active = (h: string) => h === '/' ? path === '/' : path.startsWith(h)
  return (
    <nav aria-label="Hoofdmenu" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0">
      <ul className="grid grid-cols-5 lg:block lg:space-y-1">
        {ITEMS.map(([href, name, Icon, short]) => (
          <li key={href}><Link href={href} aria-current={active(href) ? 'page' : undefined} className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-sm ${active(href) ? 'text-ink lg:bg-raised' : 'text-soft hover:text-ink'}`}>
            <Icon className={`size-5 lg:size-4 ${active(href) ? 'text-accent' : ''}`} aria-hidden /><span className="lg:hidden">{short}</span><span className="hidden lg:inline">{name}</span>
            {href === '/nieuws' && unread > 0 && <span className="num absolute left-[calc(50%+.5rem)] top-1.5 rounded-full bg-accent px-1.5 text-[10px] font-semibold text-accent-ink lg:static lg:ml-auto">{unread > 99 ? '99+' : unread}<span className="sr-only"> ongelezen</span></span>}
          </Link></li>))}
      </ul>
    </nav>
  )
}
export function SubTabs({ tabs }: { tabs: [string, string][] }) {
  const path = usePathname(), ref = useRef<HTMLDivElement>(null)
  const current = [...tabs].sort((a, b) => b[0].length - a[0].length).find(([h]) => path === h || path.startsWith(`${h}/`))?.[0]
  useEffect(() => { const el = ref.current?.querySelector<HTMLElement>('[aria-current]'); if (el && ref.current) ref.current.scrollLeft = el.offsetLeft - 32 }, [current])
  return <nav aria-label="Onderdelen" className="scroll-x relative -mx-4 mb-6 border-b border-line px-4 sm:mx-0 sm:px-0" ref={ref}><ul className="flex gap-5">{tabs.map(([href, name]) => (
    <li key={href}><Link href={href} aria-current={current === href ? 'page' : undefined} className={`flex min-h-11 items-center whitespace-nowrap border-b-2 text-sm ${current === href ? 'border-accent text-ink' : 'border-transparent text-soft hover:text-ink'}`}>{name}</Link></li>))}</ul></nav>
}
