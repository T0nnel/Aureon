/**
 * Sentry integration — env-gated scaffold.
 *
 * This module is a no-op unless SENTRY_DSN is set. When a DSN exists it
 * initializes the Node SDK once and exposes a capture helper used by the
 * structured logger. The `@sentry/nextjs` wizard can later take over config
 * (`npx @sentry/wizard@latest -i nextjs`); this module keeps working either
 * way because captureError guards on `client` being initialized.
 *
 * Environment variables (all optional):
 *   SENTRY_DSN            — enables reporting when set
 *   SENTRY_ENVIRONMENT    — defaults to NODE_ENV
 *   SENTRY_TRACES_SAMPLE_RATE — defaults to 0.1 in prod, 0 otherwise
 *   SENTRY_RELEASE        — release identifier (git sha on Vercel)
 */

type SentryClient = {
  captureException: (err: unknown, hint?: Record<string, unknown>) => string
  captureMessage: (msg: string, severity?: 'info' | 'warning' | 'error') => string
  setTag: (key: string, value: string) => void
}

let client: SentryClient | null = null
let initAttempted = false

export function isSentryEnabled(): boolean {
  return Boolean(process.env.SENTRY_DSN)
}

/**
 * Lazily initialize the Sentry Node SDK on first use. Never throws.
 */
async function ensureInitialized(): Promise<SentryClient | null> {
  if (initAttempted) return client
  initAttempted = true

  if (!isSentryEnabled()) return null

  try {
    const Sentry = await import('@sentry/nextjs')
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
      release: process.env.SENTRY_RELEASE,
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0,
    })
    client = Sentry as unknown as SentryClient
  } catch {
    client = null
  }
  return client
}

/**
 * Fire-and-forget capture used by the logger. Safe to call from any runtime;
 * resolves silently when Sentry is not configured.
 */
export async function captureError(
  err: unknown,
  context: {
    level: 'warn' | 'error'
    event: string
    fields?: { orgId?: string; requestId?: string; meta?: Record<string, unknown> }
  } = { level: 'error', event: 'unknown' },
): Promise<void> {
  try {
    const c = await ensureInitialized()
    if (!c) return

    const { level, event, fields } = context
    const scopeExtras = {
      tags: {
        aureon_event: event,
        ...(fields?.orgId ? { orgId: String(fields.orgId) } : {}),
      },
      extra: {
        aureon_event: event,
        ...(fields?.meta && typeof fields.meta === 'object' ? { meta: fields.meta } : {}),
      },
    }

    if (err instanceof Error) {
      c.captureException(err, scopeExtras)
    } else if (level === 'error') {
      c.captureMessage(`${event}: ${String(err)}`, 'error')
    } else {
      c.captureMessage(`${event}: ${String(err)}`, 'warning')
    }
  } catch {
    // never throw from telemetry
  }
}
