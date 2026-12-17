import { and, desc, gte, isNotNull, lt, sql } from 'drizzle-orm'
import { db } from '@/db'
import { pageViews } from '@/db/schema'

export const RETENTION_DAYS = 180
export const RANGE_OPTIONS = [7, 30, 90] as const

export interface DailyPoint { day: string; views: number; visitors: number }
export interface Ranked { label: string; views: number; visitors: number }

export interface VisitorStats {
  days: number
  liveNow: number
  today: { views: number; visitors: number }
  totals: { views: number; visitors: number }
  daily: DailyPoint[]
  topPages: Ranked[]
  sources: Ranked[]
  campaigns: Ranked[]
  countries: Ranked[]
  devices: Ranked[]
}

const views = sql<number>`count(*)::int`
const visitors = sql<number>`count(distinct ${pageViews.visitorHash})::int`

function startOfUtcDay(daysAgo: number) {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() - daysAgo)
  return d
}

/** Aggregates over the last `days` UTC days (including today). */
export async function getVisitorStats(days: number): Promise<VisitorStats> {
  const since = startOfUtcDay(days - 1)
  const todayStart = startOfUtcDay(0)
  const liveSince = new Date(Date.now() - 30 * 60 * 1000)
  const inRange = gte(pageViews.createdAt, since)
  const dayExpr = sql`date_trunc('day', ${pageViews.createdAt})`

  const [dailyRows, todayRows, liveRows, pageRows, sourceRows, campaignRows, countryRows, deviceRows] = await Promise.all([
    db.select({ day: sql<string>`to_char(${dayExpr}, 'YYYY-MM-DD')`, views, visitors })
      .from(pageViews).where(inRange).groupBy(dayExpr).orderBy(dayExpr),
    db.select({ views, visitors }).from(pageViews).where(gte(pageViews.createdAt, todayStart)),
    db.select({ visitors }).from(pageViews).where(gte(pageViews.createdAt, liveSince)),
    db.select({ label: pageViews.path, views, visitors })
      .from(pageViews).where(inRange).groupBy(pageViews.path).orderBy(desc(views)).limit(10),
    // Referrers are only known on the first page of a visit, so count entry views only.
    // A null referrer_host on an entry view means the visitor arrived directly.
    db.select({ label: sql<string>`coalesce(${pageViews.referrerHost}, 'Direct / unknown')`, views, visitors })
      .from(pageViews).where(and(inRange, sql`${pageViews.isEntry} = true`))
      .groupBy(sql`coalesce(${pageViews.referrerHost}, 'Direct / unknown')`).orderBy(desc(views)).limit(8),
    db.select({ label: pageViews.utmSource, views, visitors })
      .from(pageViews).where(and(inRange, isNotNull(pageViews.utmSource)))
      .groupBy(pageViews.utmSource).orderBy(desc(views)).limit(5),
    db.select({ label: pageViews.country, views, visitors })
      .from(pageViews).where(and(inRange, isNotNull(pageViews.country)))
      .groupBy(pageViews.country).orderBy(desc(visitors)).limit(8),
    db.select({ label: pageViews.device, views, visitors })
      .from(pageViews).where(inRange).groupBy(pageViews.device).orderBy(desc(views)),
  ])

  // Fill days with no traffic so the chart has a continuous axis.
  const byDay = new Map(dailyRows.map((r) => [r.day, r]))
  const daily: DailyPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const key = startOfUtcDay(i).toISOString().slice(0, 10)
    const row = byDay.get(key)
    daily.push({ day: key, views: row?.views ?? 0, visitors: row?.visitors ?? 0 })
  }

  const clean = (rows: { label: string | null; views: number; visitors: number }[]): Ranked[] =>
    rows.map((r) => ({ label: r.label ?? 'Unknown', views: r.views, visitors: r.visitors }))

  return {
    days,
    liveNow: liveRows[0]?.visitors ?? 0,
    today: { views: todayRows[0]?.views ?? 0, visitors: todayRows[0]?.visitors ?? 0 },
    // Visitor ids rotate daily, so the period total is the sum of each day's unique visitors.
    totals: {
      views: daily.reduce((n, d) => n + d.views, 0),
      visitors: daily.reduce((n, d) => n + d.visitors, 0),
    },
    daily,
    topPages: clean(pageRows),
    sources: clean(sourceRows),
    campaigns: clean(campaignRows),
    countries: clean(countryRows),
    devices: clean(deviceRows),
  }
}

/** Deletes page views older than the retention window. Cheap: `created_at` is indexed. */
export async function purgeOldPageViews(retentionDays: number = RETENTION_DAYS) {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)
  await db.delete(pageViews).where(lt(pageViews.createdAt, cutoff))
}
