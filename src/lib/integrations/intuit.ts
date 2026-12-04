/**
 * Intuit OAuth 2.0 helpers: discovery document, token exchange / refresh / revoke.
 *
 * Answers to Intuit's app-assessment questions this module backs:
 *  - "Did you use the Intuit discovery document to get the latest endpoints?"  -> getIntuitEndpoints()
 *  - "Can your app handle invalid_grant / expired refresh tokens?"             -> IntuitAuthError.permanent
 *  - "Does your app capture intuit_tid from response headers?"                 -> every call logs intuit_tid
 */
import { log } from '@/lib/logger'

export type IntuitEnvironment = 'sandbox' | 'production'

export function getIntuitEnvironment(): IntuitEnvironment {
  return (process.env.QUICKBOOKS_ENVIRONMENT || '').trim().toLowerCase() === 'production' ? 'production' : 'sandbox'
}

export interface IntuitEndpoints {
  authorization_endpoint: string
  token_endpoint: string
  revocation_endpoint: string
}

const DISCOVERY_URL: Record<IntuitEnvironment, string> = {
  production: 'https://developer.api.intuit.com/.well-known/openid_configuration',
  sandbox: 'https://developer.api.intuit.com/.well-known/openid_sandbox_configuration',
}

/** Used only if the discovery document cannot be fetched or fails validation. */
export const FALLBACK_ENDPOINTS: IntuitEndpoints = {
  authorization_endpoint: 'https://appcenter.intuit.com/connect/oauth2',
  token_endpoint: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',
  revocation_endpoint: 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke',
}

function isTrustedIntuitUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && (u.hostname === 'intuit.com' || u.hostname.endsWith('.intuit.com'))
  } catch {
    return false
  }
}

/** Accept only https URLs on intuit.com; anything else falls back per field. */
export function sanitizeEndpoints(raw: unknown): IntuitEndpoints {
  const doc = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const pick = (key: keyof IntuitEndpoints) => (isTrustedIntuitUrl(doc[key]) ? (doc[key] as string) : FALLBACK_ENDPOINTS[key])
  return {
    authorization_endpoint: pick('authorization_endpoint'),
    token_endpoint: pick('token_endpoint'),
    revocation_endpoint: pick('revocation_endpoint'),
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
let endpointCache: { env: IntuitEnvironment; at: number; value: IntuitEndpoints } | null = null

export async function getIntuitEndpoints(): Promise<IntuitEndpoints> {
  const env = getIntuitEnvironment()
  if (endpointCache && endpointCache.env === env && Date.now() - endpointCache.at < DAY_MS) {
    return endpointCache.value
  }
  try {
    const res = await fetch(DISCOVERY_URL[env], { signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(`discovery HTTP ${res.status}`)
    const value = sanitizeEndpoints(await res.json())
    endpointCache = { env, at: Date.now(), value }
    return value
  } catch (error) {
    log.warn('qbo.discovery_failed_using_fallback', { meta: { env } }, error)
    return FALLBACK_ENDPOINTS
  }
}

export class IntuitAuthError extends Error {
  constructor(
    message: string,
    public readonly code: string | undefined,
    /** True when the grant is dead (expired/revoked): the customer must reconnect. */
    public readonly permanent: boolean,
    public readonly intuitTid: string | null = null,
  ) {
    super(message)
    this.name = 'IntuitAuthError'
  }
}

function basicAuth(): string {
  const id = process.env.QUICKBOOKS_CLIENT_ID
  const secret = process.env.QUICKBOOKS_CLIENT_SECRET
  if (!id || !secret) throw new IntuitAuthError('QuickBooks client credentials are not configured', 'config', false)
  return Buffer.from(`${id}:${secret}`).toString('base64')
}

export interface IntuitTokenResponse {
  access_token: string
  refresh_token: string
  expires_in: number
  x_refresh_token_expires_in?: number
}

async function postToken(params: Record<string, string>, op: string): Promise<IntuitTokenResponse> {
  const { token_endpoint } = await getIntuitEndpoints()
  let res: Response
  try {
    res = await fetch(token_endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basicAuth()}`,
      },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(20_000),
    })
  } catch (error) {
    if (error instanceof IntuitAuthError) throw error
    throw new IntuitAuthError(`Network error during QuickBooks ${op}`, 'network', false)
  }

  const tid = res.headers.get('intuit_tid')
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    const code = typeof body.error === 'string' ? body.error : undefined
    // invalid_grant = expired, revoked or already-rotated refresh token / used code.
    const permanent = (res.status === 400 || res.status === 401) && code === 'invalid_grant'
    log.error('qbo.token_request_failed', { meta: { op, status: res.status, code, intuit_tid: tid } })
    throw new IntuitAuthError(`QuickBooks ${op} failed (HTTP ${res.status}${code ? `, ${code}` : ''})`, code, permanent, tid)
  }
  log.info('qbo.token_request_ok', { meta: { op, intuit_tid: tid } })
  return (await res.json()) as IntuitTokenResponse
}

export function exchangeAuthorizationCode(code: string, redirectUri: string) {
  return postToken({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }, 'token exchange')
}

export function refreshQuickBooksToken(refreshToken: string) {
  return postToken({ grant_type: 'refresh_token', refresh_token: refreshToken }, 'token refresh')
}

/** Best effort: tells Intuit to invalidate the grant when a customer disconnects in Aureon. */
export async function revokeQuickBooksToken(token: string): Promise<boolean> {
  try {
    const { revocation_endpoint } = await getIntuitEndpoints()
    const res = await fetch(revocation_endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth()}`,
      },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(15_000),
    })
    const tid = res.headers.get('intuit_tid')
    if (!res.ok) log.warn('qbo.revoke_failed', { meta: { status: res.status, intuit_tid: tid } })
    return res.ok
  } catch (error) {
    log.warn('qbo.revoke_error', {}, error)
    return false
  }
}
