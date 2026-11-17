'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bot, ShieldCheck, Users, FileText, LayoutDashboard, Settings, Repeat } from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/daily-brief', label: 'Daily Brief', icon: Bot, isPro: true, activeIconClass: 'text-primary' },
  { href: '/dashboard/clients', label: 'Clients', icon: Users },
  { href: '/dashboard/invoices', label: 'Invoices', icon: FileText },
  { href: '/dashboard/recurring-invoices', label: 'Recurring', icon: Repeat },
  { href: '/dashboard/approvals', label: 'Approvals', icon: ShieldCheck, activeIconClass: 'text-emerald-500' },
  { href: '/dashboard/agents', label: 'AI Team', icon: Bot, activeIconClass: 'text-primary' },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

import { hasFeature } from '@/lib/plans'

export function DesktopNav({ plan = 'trial', basePath = '/dashboard' }: { plan?: string, basePath?: string }) {
  const pathname = usePathname()

  const visibleNavItems = navItems.filter(item => {
    if (item.isPro && !hasFeature(plan, 'daily_nova_scan')) return false
    return true
  })

  return (
    <nav className="hidden md:flex flex-col gap-2">
      {visibleNavItems.map(({ href, label, icon: Icon, exact, activeIconClass, isPro }) => {
        const actualHref = href.replace('/dashboard', basePath)
        const isActive = exact ? pathname === actualHref : pathname.startsWith(actualHref)
        return (
          <Link
            key={actualHref}
            href={actualHref}
            className={`flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
              isActive
                ? 'bg-primary/10 text-primary'
                : 'hover:bg-muted/50 text-muted-foreground hover:text-foreground'
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon className={`h-4 w-4 ${isActive ? activeIconClass || 'text-primary' : ''}`} />
              {label}
            </div>
            {isPro && (
              <span className="bg-primary/20 text-primary text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                PRO
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

export function MobileNav({ plan = 'trial', basePath = '/dashboard' }: { plan?: string, basePath?: string }) {
  const pathname = usePathname()

  const visibleNavItems = navItems.filter(item => {
    if (item.isPro && !hasFeature(plan, 'daily_nova_scan')) return false
    return true
  })

  return (
    <div className="md:hidden flex items-center border-t border-border/40 bg-background/70">
      {visibleNavItems.map(({ href, label, icon: Icon, exact, activeIconClass }) => {
        const actualHref = href.replace('/dashboard', basePath)
        const isActive = exact ? pathname === actualHref : pathname.startsWith(actualHref)
        return (
          <Link
            key={actualHref}
            href={actualHref}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
              isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className={`h-4 w-4 ${isActive ? activeIconClass || 'text-primary' : ''}`} />
            {label}
          </Link>
        )
      })}
    </div>
  )
}
