/**
 * Single place that hands out a QuickBooks client with a valid access token.
 *
 * Backs Intuit's questions:
 *  - access-token refresh handling (proactive, 5 minutes before expiry, and reactive on HTTP 401)
 *  - expired refresh token / invalid_grant  -> status 'expired' + "please reconnect" in the UI
 *  - retry of failed authorization requests -> transient failures keep the connection and retry next run
 *  - refresh-token rotation                 -> the NEW refresh token is stored before anything else
 */
import { db } from '@/db'
import { integrations } from '@/db/schema'
import { eq, and } from 'drizzle-orm'
import { decryptToken, encryptToken } from './crypto'
import { QuickBooksProvider, QuickBooksApiError } from './providers/quickbooks'
import { IntuitAuthError, refreshQuickBooksToken } from './intuit'
import { log } from '@/lib/logger'

export class QuickBooksNotConnectedError extends Error {
  constructor() {
    // Message is matched by the cron to stay quiet for orgs without QuickBooks.
    super('QuickBooks integration not found or incomplete')
    this.name = 'QuickBooksNotConnectedError'
  }
}

export class QuickBooksReconnectRequiredError extends Error {
  constructor() {
    super('QuickBooks authorization expired or was revoked. Please reconnect QuickBooks in Settings > Integrations.')
    this.name = 'QuickBooksReconnectRequiredError'
  }
}

type IntegrationRow = typeof integrations.$inferSelect

/** One refresh at a time per integration: concurrent refreshes would invalidate each other's rotated token. */
const refreshLocks = new Map<string, Promise<string>>()

function refreshAccessToken(integration: IntegrationRow): Promise<string> {
  const existing = refreshLocks.get(integration.id)
  if (existing) return existing

  const promise = (async () => {
    try {
      const refreshed = await refreshQuickBooksToken(decryptToken(integration.refreshTokenEncrypted!))
      // Persist the rotated refresh token immediately.
      await db
        .update(integrations)
        .set({
          accessTokenEncrypted: encryptToken(refreshed.access_token),
          refreshTokenEncrypted: encryptToken(refreshed.refresh_token),
          tokenExpiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
          updatedAt: new Date(),
        })
        .where(eq(integrations.id, integration.id))
      return refreshed.access_token
    } catch (error) {
      if (error instanceof IntuitAuthError && error.permanent) {
        await db
          .update(integrations)
          .set({
            status: 'expired',
            lastSyncStatus: 'error',
            lastSyncError: new QuickBooksReconnectRequiredError().message,
            updatedAt: new Date(),
          })
          .where(eq(integrations.id, integration.id))
        log.warn('qbo.reconnect_required', { orgId: integration.organizationId })
        throw new QuickBooksReconnectRequiredError()
      }
      // Transient (network, 5xx, 429) or configuration error: keep the connection, retry on the next run.
      throw error
    }
  })().finally(() => refreshLocks.delete(integration.id))

  refreshLocks.set(integration.id, promise)
  return promise
}

export async function getQuickBooksClient(
  organizationId: string,
  opts: { forceRefresh?: boolean } = {},
): Promise<{ qb: QuickBooksProvider; integration: IntegrationRow }> {
  const integration = await db.query.integrations.findFirst({
    where: and(eq(integrations.organizationId, organizationId), eq(integrations.provider, 'quickbooks')),
  })

  if (
    !integration ||
    integration.status === 'disconnected' ||
    !integration.accessTokenEncrypted ||
    !integration.refreshTokenEncrypted ||
    !integration.externalAccountId
  ) {
    throw new QuickBooksNotConnectedError()
  }
  // Refresh token is known to be dead: do not hammer Intuit, wait for the customer to reconnect.
  if (integration.status === 'expired') throw new QuickBooksReconnectRequiredError()

  const expiresSoon =
    !integration.tokenExpiresAt || Date.now() >= integration.tokenExpiresAt.getTime() - 5 * 60_000
  const accessToken =
    opts.forceRefresh || expiresSoon
      ? await refreshAccessToken(integration)
      : decryptToken(integration.accessTokenEncrypted)

  return { qb: new QuickBooksProvider(accessToken, integration.externalAccountId), integration }
}

/**
 * Runs `fn` with a valid client. If QuickBooks answers 401 (token expired or revoked early),
 * refreshes once and retries once. A 401 means the request was rejected, so retrying a write is safe.
 */
export async function withQuickBooks<T>(
  organizationId: string,
  fn: (qb: QuickBooksProvider, integration: IntegrationRow) => Promise<T>,
): Promise<T> {
  let client = await getQuickBooksClient(organizationId)
  try {
    return await fn(client.qb, client.integration)
  } catch (error) {
    if (error instanceof QuickBooksApiError && error.isAuthError) {
      client = await getQuickBooksClient(organizationId, { forceRefresh: true })
      return fn(client.qb, client.integration)
    }
    throw error
  }
}
