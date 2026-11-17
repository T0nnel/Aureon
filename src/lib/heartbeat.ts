/**
 * Cron dead-man switch — heartbeat pings to an external monitor.
 *
 * The scan route pings CRON_HEARTBEAT_URL after every invocation and
 * `${CRON_HEARTBEAT_URL}/fail` when a run errors. If pings STOP arriving
 * (deploy broke the cron, Vercel schedule misconfigured, account suspended,
 * route crashing before handler code), the monitor alerts — the only way to
 * detect a *silently dead* cron, which error tracking cannot see because it
 * never receives an event from an invocation that never happens.
 *
 * Compatible with heartbeat.services (free), healthchecks.io, deadmanssnitch,
 * or any monitor that accepts "GET url = alive".
 *
 * Design constraints:
 * - Fire-and-forget: a monitor outage must never fail the cron run itself.
 * - Best-effort delivery within the serverless request lifetime (awaited,
 *   but errors swallowed) — pings after the function returns would be lost.
 * - Only pinged AFTER auth passes, so unauthenticated hammering of the cron
 *   URL cannot fake liveness.
 */

const PING_TIMEOUT_MS = 3_000

/**
 * Ping the monitor's success endpoint. Call after every cron invocation,
 * success or handled failure (the /fail endpoint distinguishes them).
 */
export async function pingHeartbeat(ok: boolean, detail?: { processed?: number; errors?: number }): Promise<void> {
  const base = process.env.CRON_HEARTBEAT_URL
  if (!base) return // not configured — dead-man switch disabled

  const url = ok ? base : `${base.replace(/\/+$/, '')}/fail`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS)

  try {
    await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      // healthchecks.io accepts an optional body as run context; other
      // monitors ignore it. Keep it tiny.
      body: detail ? JSON.stringify(detail) : undefined,
    })
  } catch {
    // Never let monitoring break the monitored. The next successful run
    // will re-ping; if the app can't reach the monitor, the monitor's own
    // timeout fires and alerts — which is the correct signal anyway.
  } finally {
    clearTimeout(timer)
  }
}
