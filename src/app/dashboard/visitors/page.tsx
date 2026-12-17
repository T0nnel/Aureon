import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Activity, Eye, Users, Zap } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getAuthenticatedUserAndOrg } from '@/utils/auth'
import { isAdminEmail } from '@/lib/admin'
import { getVisitorStats, RANGE_OPTIONS, RETENTION_DAYS, type Ranked, type VisitorStats } from '@/lib/visitor-stats'
import { ExcludeMeToggle } from './exclude-me-toggle'

export const dynamic = 'force-dynamic'

const nf = new Intl.NumberFormat('en-US')
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

function countryName(code: string) {
  try {
    return regionNames.of(code) || code
  } catch {
    return code
  }
}

function formatDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function StatCard({ label, value, hint, icon: Icon }: { label: string; value: number; hint: string; icon: typeof Users }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">{label}</CardTitle>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold tabular-nums sm:text-3xl">{nf.format(value)}</div>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}

function RankedList({ title, description, rows, format }: { title: string; description?: string; rows: Ranked[]; format?: (label: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.views))
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Nothing recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{format ? format(r.label) : r.label}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {nf.format(r.visitors)} <span className="text-xs">visitors</span> · {nf.format(r.views)} <span className="text-xs">views</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (r.views / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function DailyChart({ stats }: { stats: VisitorStats }) {
  const max = Math.max(1, ...stats.daily.map((d) => d.views))
  const first = stats.daily[0]?.day
  const mid = stats.daily[Math.floor(stats.daily.length / 2)]?.day
  const last = stats.daily[stats.daily.length - 1]?.day

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Traffic by day</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" />Visitors</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary/25" />Page views</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto pb-1">
          <div style={{ minWidth: stats.daily.length * 7 }}>
            <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`Daily visitors and page views for the last ${stats.days} days`}>
              {stats.daily.map((d) => (
                <div
                  key={d.day}
                  title={`${formatDay(d.day)}: ${d.visitors} visitors, ${d.views} page views`}
                  className="relative flex h-full flex-1 items-end"
                >
                  <div className="relative w-full rounded-t-sm bg-primary/25" style={{ height: `${d.views ? Math.max(2, (d.views / max) * 100) : 0}%` }}>
                    <div className="absolute inset-x-0 bottom-0 rounded-t-sm bg-primary" style={{ height: `${d.views ? (d.visitors / d.views) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
              <span>{first && formatDay(first)}</span>
              <span>{mid && formatDay(mid)}</span>
              <span>{last && formatDay(last)}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default async function VisitorsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  // Visitor data is site-wide, not per workspace, so it is restricted to platform admins.
  const authData = await getAuthenticatedUserAndOrg()
  if (!isAdminEmail(authData?.user.email)) notFound()

  const { range } = await searchParams
  const requested = Number(range)
  const days = (RANGE_OPTIONS as readonly number[]).includes(requested) ? requested : 30

  let stats: VisitorStats | null = null
  try {
    stats = await getVisitorStats(days)
  } catch (err) {
    console.error('[visitors] query failed:', err instanceof Error ? err.message : err)
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Visitors</h1>
          <p className="mt-1 text-sm text-muted-foreground">Who is landing on your public site, and where they come from.</p>
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <nav aria-label="Date range" className="inline-flex rounded-lg border border-border p-0.5">
            {RANGE_OPTIONS.map((r) => (
              <Link
                key={r}
                href={`/dashboard/visitors?range=${r}`}
                aria-current={r === days ? 'page' : undefined}
                className={`flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium transition-colors sm:flex-none ${r === days ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {r} days
              </Link>
            ))}
          </nav>
          <ExcludeMeToggle />
        </div>
      </div>

      {!stats ? (
        <Card className="border-amber-500/30">
          <CardHeader>
            <CardTitle className="text-base">Visitor tracking isn&apos;t set up yet</CardTitle>
            <CardDescription>
              The <code className="rounded bg-muted px-1 py-0.5 text-xs">page_views</code> table doesn&apos;t exist in your database. Run
              <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">supabase/migrations/0004_page_views.sql</code>
              in the Supabase SQL editor, then reload this page.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Live now" value={stats.liveNow} hint="Visitors in the last 30 min" icon={Zap} />
            <StatCard label="Today" value={stats.today.visitors} hint={`${nf.format(stats.today.views)} page views (UTC day)`} icon={Activity} />
            <StatCard label={`Visitors · ${days}d`} value={stats.totals.visitors} hint="Unique per day, summed" icon={Users} />
            <StatCard label={`Page views · ${days}d`} value={stats.totals.views} hint="All public pages" icon={Eye} />
          </div>

          {stats.totals.views === 0 && (
            <Card className="border-dashed">
              <CardContent className="space-y-2 py-6 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">No visits recorded yet.</p>
                <p>
                  Tracking starts once this version is deployed. To test it, open your homepage in a private window with Do Not Track off
                  (and without &ldquo;Don&apos;t count my visits&rdquo; enabled in that browser), then refresh this page.
                </p>
              </CardContent>
            </Card>
          )}

          <DailyChart stats={stats} />

          <div className="grid gap-4 lg:grid-cols-2">
            <RankedList title="Top pages" rows={stats.topPages} />
            <RankedList title="Where visitors come from" description="Referring sites, counted on the first page of each visit" rows={stats.sources} />
            <RankedList title="Countries" rows={stats.countries} format={countryName} />
            <RankedList title="Devices" rows={stats.devices} format={(l) => l.charAt(0).toUpperCase() + l.slice(1)} />
            {stats.campaigns.length > 0 && (
              <RankedList title="Campaigns" description="From ?utm_source= links" rows={stats.campaigns} />
            )}
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Privacy-friendly by design: no cookies, no IP addresses stored. Each visitor gets an anonymous id that changes every day, so the
            same person returning on another day counts again. Times are UTC, bots and Do Not Track visitors are skipped, and records are
            deleted after {RETENTION_DAYS} days.
          </p>
        </>
      )}
    </div>
  )
}
