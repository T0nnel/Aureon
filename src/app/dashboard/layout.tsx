import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { LogOut } from 'lucide-react'
import { DesktopNav, MobileNav } from '@/components/nav-links'
import { TrialBanner } from '@/components/trial-banner'
import { isAdminEmail } from '@/lib/admin'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const authData = await getAuthenticatedUserAndOrg()

  if (!authData?.user) return redirect('/login')
  if (!authData.organization) return redirect('/onboarding')

  const orgName = authData.organization.name || 'Aureon Workspace'
  const userEmail = authData.user.email || ''
  const plan = authData.organization.plan || 'free'
  const isAdmin = isAdminEmail(authData.user.email)

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
          <Link href="/dashboard" aria-label="Aureon overview" className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Image src="/aureon-logo.png" alt="Aureon" width={455} height={112} priority className="h-5 w-auto object-contain object-left" />
          </Link>
        </div>
        <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Workspace</p>
          <DesktopNav plan={plan} isAdmin={isAdmin} />
        </nav>
        <div className="border-t border-border p-3">
          <div className="truncate px-3 pb-2 text-xs text-muted-foreground" title={userEmail}>{userEmail}</div>
          <form action="/auth/signout" method="post">
            <Button variant="ghost" size="sm" type="submit" className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive">
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <TrialBanner plan={authData.organization.plan} trialEndsAt={authData.organization.trialEndsAt} />

        <header className="sticky top-0 z-40 hidden h-14 shrink-0 items-center justify-between border-b border-border bg-background/95 px-6 backdrop-blur-sm md:flex">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-muted-foreground">Workspace</span><span aria-hidden="true" className="text-border">/</span>
            <span className="truncate font-medium">{orgName}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-emerald-600" />Your data is private</span>
            <ThemeToggle />
          </div>
        </header>

        <header className="sticky top-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-sm md:hidden">
          <Link href="/dashboard" aria-label="Aureon overview"><Image src="/aureon-logo.png" alt="Aureon" width={455} height={112} priority className="h-4 w-auto object-contain object-left" /></Link>
          <div className="flex items-center gap-2"><ThemeToggle /><form action="/auth/signout" method="post"><Button variant="ghost" size="icon" type="submit" aria-label="Sign out"><LogOut className="h-4 w-4" /></Button></form></div>
        </header>

        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
          <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>

        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
          <MobileNav plan={plan} isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  )
}
