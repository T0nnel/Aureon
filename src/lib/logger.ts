/**
 * Structured logger for Aureon.
 *
 * JSON lines on stdout — one event per line, greppable in any log drain
 * (Vercel, Datadog, Better Stack, etc.). Three hard rules:
 *
 * 1. Never log secrets: `scrub()` strips keys matching sensitive patterns.
 * 2. never throw: if logging itself fails, the request continues.
 * 3. Errors log name + message + stack; extra fields ride in `meta`.
 *
 * Usage:
 *   log.info('invoice.generated', { orgId, meta: { invoiceId } })
 *   log.error('webhook.verify_failed', { meta: { provider: 'lemonsqueezy' } }, err)
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogFields {
  /** Organization ID — present on ~every event so a drain can filter per-tenant. */
  orgId?: string
  /** Request-scoped identifier (request id, cron invocation id, webhook delivery id). */
  requestId?: string
  /** Any additional structured payload. */
  meta?: Record<string, unknown>
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
}

const REDACTED = '[REDACTED]'
// Keys that never belong in logs.
const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|api[-_]?key|authorization|cookie|credential|refresh|access[-_]?token|signature|nonce/i

function scrub(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value
  if (depth > 4) return '[max-depth]' // protect against circular/deep structures

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(value.stack ? { stack: value.stack.split('\n').slice(0, 12).join('\n') } : {}),
    }
  }

  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrub(v, depth + 1))

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : scrub(val, depth + 1)
      if (out[key] === undefined) delete out[key]
    }
    return out
  }

  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'function') return '[fn]'
  return value
}

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      error: {
        name: err.name,
        message: err.message,
        ...(err.stack ? { stack: err.stack.split('\n').slice(0, 12).join('\n') } : {}),
      },
    }
  }
  if (typeof err === 'string') return { error: { message: err } }
  return { error: scrub(err) }
}

function emit(level: LogLevel, event: string, fields?: LogFields, err?: unknown): void {
  try {
    const configured = process.env.LOG_LEVEL as LogLevel | undefined
    const minLevel: LogLevel =
      configured && configured in LEVEL_PRIORITY
        ? configured
        : process.env.NODE_ENV === 'production'
          ? 'info'
          : 'debug'
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[minLevel]) {
      return
    }

    const entry = {
      ts: new Date().toISOString(),
      level,
      event,
      ...(fields?.orgId ? { orgId: fields.orgId } : {}),
      ...(fields?.requestId ? { requestId: fields.requestId } : {}),
      ...(fields?.meta ? { meta: scrub(fields.meta) } : {}),
      ...(err !== undefined ? serializeError(err) : {}),
    }

    const line = JSON.stringify(entry)
    if (level === 'error') console.error(line)
    else if (level === 'warn') console.warn(line)
    else console.log(line)
  } catch {
    // Logging must never take the request down with it.
  }

  // Fan out to Sentry when configured. Fire-and-forget; failures here must
  // not affect the log line above or the request.
  if (level === 'error' || level === 'warn') {
    try {
      // Dynamic import keeps Sentry out of the hot path; no-ops cleanly if
      // the package is absent or unconfigured.
      void import('./sentry')
        .then((m) => m.captureError(err ?? event, { level, event, fields }))
        .catch(() => {})
    } catch {
      // ignore
    }
  }
}

export const log = {
  debug: (event: string, fields?: LogFields) => emit('debug', event, fields),
  info: (event: string, fields?: LogFields) => emit('info', event, fields),
  warn: (event: string, fields?: LogFields, err?: unknown) => emit('warn', event, fields, err),
  error: (event: string, fields?: LogFields, err?: unknown) => emit('error', event, fields, err),
  /** Escape hatch for one-off needs; still scrubbed. */
  scrub,
}
