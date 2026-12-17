'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bot, ChevronDown, Eye, FileText, LayoutDashboard, Repeat, Settings, ShieldCheck, Users } from 'lucide-react'
import { hasFeature } from '@/lib/plans'

const navItems = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/daily-brief', label: 'Daily Brief', icon: Bot, isPro: true },
  { href: '/dashboard/clients', label: 'Clients', icon: Users },
  { href: '/dashboard/invoices', label: 'Invoices', icon: FileText },
  { href: '/dashboard/recurring-invoices', label: 'Recurring', icon: Repeat },
  { href: '/dashboard/approvals', label: 'Approvals', icon: ShieldCheck },
  { href: '/dashboard/agents', label: 'AI Team', icon: Bot },
  { href: '/dashboard/visitors', label: 'Visitors', icon: Eye, adminOnly: true },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

function getVisibleItems(plan: string, isAdmin = false) {
  return navItems.filter(item => (!item.isPro || hasFeature(plan, 'daily_nova_scan')) && (!item.adminOnly || isAdmin))
}

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

export function DesktopNav({ plan = 'trial', basePath = '/dashboard', isAdmin = false }: { plan?: string; basePath?: string; isAdmin?: boolean }) {
  const pathname = usePathname()

  return <nav className="hidden flex-col gap-1 md:flex">
    {getVisibleItems(plan, isAdmin).map(({ href, label, icon: Icon, exact }) => {
      const actualHref = href.replace('/dashboard', basePath)
      const active = isActive(pathname, actualHref, exact)
      return <Link key={actualHref} href={actualHref} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'}`}>
        <Icon aria-hidden="true" className="h-4 w-4" />{label}
      </Link>
    })}
  </nav>
}

export function MobileNav({ plan = 'trial', basePath = '/dashboard', isAdmin = false }: { plan?: string; basePath?: string; isAdmin?: boolean }) {
  const pathname = usePathname()
  const visibleItems = getVisibleItems(plan, isAdmin)
  const primaryPaths = ['/dashboard', '/dashboard/invoices', '/dashboard/clients', '/dashboard/approvals']
  const primaryItems = primaryPaths.map(href => visibleItems.find(item => item.href === href)).filter((item): item is (typeof navItems)[number] => Boolean(item))
  const moreItems = visibleItems.filter(item => !primaryPaths.includes(item.href))
  const moreIsActive = moreItems.some(({ href }) => isActive(pathname, href))

  return <nav aria-label="Workspace" className="flex h-16 items-stretch justify-around px-1">
    {primaryItems.map(({ href, label, icon: Icon, exact }) => {
      const actualHref = href.replace('/dashboard', basePath)
      const active = isActive(pathname, actualHref, exact)
      return <Link key={actualHref} href={actualHref} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium ${active ? 'text-primary' : 'text-muted-foreground'}`}>
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />{label}
      </Link>
    })}
    {moreItems.length > 0 && <details key={pathname} className="group relative flex flex-1">
      <summary aria-label="More workspace pages" className={`flex w-full cursor-pointer list-none flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium [&::-webkit-details-marker]:hidden ${moreIsActive ? 'text-primary' : 'text-muted-foreground'}`}>
        <ChevronDown aria-hidden="true" className="h-[18px] w-[18px] transition-transform group-open:rotate-180" />More
      </summary>
      <div className="absolute bottom-full right-1 mb-2 min-w-52 overflow-hidden rounded-lg border border-border bg-card p-1 shadow-lg">
        {moreItems.map(({ href, label, icon: Icon }) => {
          const actualHref = href.replace('/dashboard', basePath)
          const active = isActive(pathname, actualHref)
          return <Link key={actualHref} href={actualHref} aria-current={active ? 'page' : undefined} className={`flex items-center gap-2.5 rounded-md px-3 py-3 text-sm ${active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'}`}>
            <Icon aria-hidden="true" className="h-4 w-4" />{label}
          </Link>
        })}
      </div>
    </details>}
  </nav>
}
