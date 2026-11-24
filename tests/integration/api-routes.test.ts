import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import crypto from 'crypto'
import { NextRequest } from 'next/server'
import { db } from '@/db'
import { recurringInvoices } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { openRoleClients, closeRoleClients, seedTenant, truncateAll, type RoleClients } from './db'

const apiMocks = vi.hoisted(() => ({
  getAuthenticatedUserAndOrg: vi.fn(),
  getOrganizationId: vi.fn(),
  syncQuickBooksOrganization: vi.fn(),
  pingHeartbeat: vi.fn(),
}))

vi.mock('@/utils/auth', () => ({
  getAuthenticatedUserAndOrg: apiMocks.getAuthenticatedUserAndOrg,
  getOrganizationId: apiMocks.getOrganizationId,
}))

vi.mock('@/lib/integrations/sync/quickbooks-sync', () => ({
  syncQuickBooksOrganization: apiMocks.syncQuickBooksOrganization,
}))

vi.mock('@/lib/heartbeat', () => ({
  pingHeartbeat: apiMocks.pingHeartbeat,
}))

import { GET as cronGet, POST as cronPost } from '@/app/api/cron/scan/route'
import { GET as healthGet } from '@/app/api/health/route'
import { GET as quickBooksCallbackGet } from '@/app/api/integrations/quickbooks/callback/route'
import { GET as quickBooksConnectGet } from '@/app/api/integrations/quickbooks/connect/route'
import { POST as quickBooksDisconnectPost } from '@/app/api/integrations/quickbooks/disconnect/route'
import { POST as quickBooksSyncPost } from '@/app/api/integrations/quickbooks/sync/route'
import { POST as recurringCreatePost } from '@/app/api/recurring-invoices/route'
import { DELETE as recurringDelete } from '@/app/api/recurring-invoices/[id]/route'
import { PATCH as recurringStatusPatch } from '@/app/api/recurring-invoices/[id]/status/route'
import { POST as quickBooksWebhookPost } from '@/app/api/webhooks/quickbooks/route'

let rc: RoleClients

beforeAll(async () => {
  rc = await openRoleClients()
})

afterAll(async () => {
  await closeRoleClients(rc)
})

beforeEach(async () => {
  await truncateAll(rc.admin)
  apiMocks.getAuthenticatedUserAndOrg.mockReset().mockResolvedValue(null)
  apiMocks.getOrganizationId.mockReset().mockResolvedValue(null)
  apiMocks.syncQuickBooksOrganization.mockReset().mockResolvedValue({ success: true })
  apiMocks.pingHeartbeat.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

function authenticated(orgId: string, role = 'owner') {
  return {
    user: { id: 'integration-user' },
    organization: { id: orgId },
    organizationId: orgId,
    role,
  }
}

function recurringPayload(clientId: string) {
  return {
    clientId,
    title: 'API smoke recurring invoice',
    scheduleType: 'monthly',
    scheduleDay: 15,
    startDate: '2026-12-01T00:00:00.000Z',
    timezone: 'UTC',
    currency: 'USD',
    lineItems: [{ description: 'Service', quantity: 1, unitPrice: 10000, taxRate: 0, discount: 0 }],
    subtotal: 10000,
    tax: 0,
    discount: 0,
    total: 10000,
    paymentTerms: 'net_30',
    notes: null,
    customerMessage: null,
    autoSend: false,
    quickbooksCustomerId: null,
  }
}

describe('non-payment API route smoke tests', () => {
  it('serves a healthy status from the local test database without calling Nova AI', async () => {
    vi.stubEnv('NOVA_AI_URL', '')
    const response = await healthGet()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.status).toBe('ok')
    expect(body.checks.database).toBe('ok')
    expect(body.checks.nova_ai).toBe('local_heuristics')
    expect(body.nova_mode).toBe('in_process_rule_based_fallback')
  })

  it('rejects both cron methods without a configured authorization secret', async () => {
    vi.stubEnv('CRON_SECRET', '')
    vi.stubEnv('NOVA_AI_SECRET', '')
    const getResponse = await cronGet(new NextRequest('http://localhost/api/cron/scan'))
    const postResponse = await cronPost(new NextRequest('http://localhost/api/cron/scan', { method: 'POST' }))

    expect(getResponse.status).toBe(401)
    expect(postResponse.status).toBe(401)
    expect(apiMocks.syncQuickBooksOrganization).not.toHaveBeenCalled()
  })

  it('redirects a QuickBooks OAuth denial without exchanging a code', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://aureon.test')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'test-client')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'test-secret')
    vi.stubEnv('QUICKBOOKS_REDIRECT_URI', 'https://aureon.test/callback')
    const response = await quickBooksCallbackGet(
      new NextRequest('http://localhost/api/integrations/quickbooks/callback?error=access_denied'),
    )

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('https://aureon.test/dashboard/settings/integrations?error=oauth_denied')
  })

  it('fails closed when the public application URL is missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '')
    const response = await quickBooksCallbackGet(
      new NextRequest('https://internal-service:10000/api/integrations/quickbooks/callback?error=access_denied'),
    )

    expect(response.status).toBe(500)
    expect(response.headers.get('location')).toBeNull()
  })

  it('blocks QuickBooks connect for an unauthenticated caller', async () => {
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'test-client')
    vi.stubEnv('QUICKBOOKS_REDIRECT_URI', 'https://aureon.test/callback')
    const response = await quickBooksConnectGet(
      new NextRequest('http://localhost/api/integrations/quickbooks/connect?orgId=00000000-0000-4000-8000-000000000001'),
    )

    expect(response.status).toBe(401)
  })

  it('starts QuickBooks OAuth with state and a CSRF cookie without contacting Intuit', async () => {
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'test-client')
    vi.stubEnv('QUICKBOOKS_REDIRECT_URI', 'https://aureon.test/callback')
    const orgId = '00000000-0000-4000-8000-000000000001'
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(orgId))
    const response = await quickBooksConnectGet(
      new NextRequest(`http://localhost/api/integrations/quickbooks/connect?orgId=${orgId}`),
    )

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('appcenter.intuit.com/connect/oauth2')
    expect(response.headers.get('set-cookie')).toContain('qb_oauth_nonce=')
  })

  it('rejects a QuickBooks callback whose nonce does not match the cookie', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://aureon.test')
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'test-client')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'test-secret')
    vi.stubEnv('QUICKBOOKS_REDIRECT_URI', 'https://aureon.test/callback')
    const state = Buffer.from(JSON.stringify({ orgId: '00000000-0000-4000-8000-000000000001', nonce: 'different' })).toString('base64')
    const response = await quickBooksCallbackGet(new NextRequest(
      `http://localhost/api/integrations/quickbooks/callback?code=fake&realmId=123&state=${encodeURIComponent(state)}`,
      { headers: { cookie: 'qb_oauth_nonce=expected' } },
    ))

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('error=csrf_nonce_mismatch')
  })

  it('disconnects QuickBooks cleanly when no integration exists for the tenant', async () => {
    const orgId = '00000000-0000-4000-8000-000000000001'
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(orgId))
    const response = await quickBooksDisconnectPost()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ success: true })
  })

  it('returns unauthorized from the QuickBooks sync API when no workspace is authenticated', async () => {
    const response = await quickBooksSyncPost()
    expect(response.status).toBe(401)
    expect(apiMocks.syncQuickBooksOrganization).not.toHaveBeenCalled()
  })

  it('forwards an authenticated QuickBooks sync request to the mocked service', async () => {
    apiMocks.getOrganizationId.mockResolvedValue('00000000-0000-4000-8000-000000000001')
    apiMocks.syncQuickBooksOrganization.mockResolvedValue({ success: true, clientsSynced: 3, invoicesSynced: 4 })
    const response = await quickBooksSyncPost()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ success: true, clientsSynced: 3, invoicesSynced: 4 })
    expect(apiMocks.syncQuickBooksOrganization).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001')
  })

  it('creates a recurring-invoice schedule in the local test database', async () => {
    const tenant = await seedTenant(rc.admin)
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(tenant.orgId))
    const response = await recurringCreatePost(new Request('http://localhost/api/recurring-invoices', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(recurringPayload(tenant.clientId)),
    }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    const [saved] = await db.select().from(recurringInvoices).where(eq(recurringInvoices.id, body.id)).limit(1)
    expect(saved.organizationId).toBe(tenant.orgId)
    expect(saved.autoSend).toBe(false)
  })

  it('blocks pre-authorized automatic sending when creating a recurring schedule', async () => {
    const orgId = '00000000-0000-4000-8000-000000000001'
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(orgId))
    const response = await recurringCreatePost(new Request('http://localhost/api/recurring-invoices', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...recurringPayload(orgId), autoSend: true }),
    }))

    expect(response.status).toBe(400)
  })

  it('updates recurring-invoice status only for an authenticated tenant', async () => {
    const tenant = await seedTenant(rc.admin)
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(tenant.orgId))
    const response = await recurringStatusPatch(new Request('http://localhost/api/recurring-invoices/status', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'paused' }),
    }), { params: Promise.resolve({ id: tenant.recurringInvoiceId }) })

    expect(response.status).toBe(200)
    const [saved] = await db.select().from(recurringInvoices).where(eq(recurringInvoices.id, tenant.recurringInvoiceId)).limit(1)
    expect(saved.status).toBe('paused')
  })

  it('deletes a recurring schedule from the local test database when no QuickBooks link exists', async () => {
    const tenant = await seedTenant(rc.admin)
    apiMocks.getAuthenticatedUserAndOrg.mockResolvedValue(authenticated(tenant.orgId))
    const response = await recurringDelete(new Request('http://localhost/api/recurring-invoices', { method: 'DELETE' }), {
      params: Promise.resolve({ id: tenant.recurringInvoiceId }),
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ success: true })
    const [deleted] = await db.select().from(recurringInvoices).where(eq(recurringInvoices.id, tenant.recurringInvoiceId)).limit(1)
    expect(deleted).toBeUndefined()
  })

  it('rejects an invalid QuickBooks webhook signature without syncing', async () => {
    const response = await quickBooksWebhookPost(new NextRequest('http://localhost/api/webhooks/quickbooks', {
      method: 'POST',
      headers: { 'intuit-signature': 'invalid' },
      body: JSON.stringify({ eventNotifications: [] }),
    }))

    expect(response.status).toBe(401)
    expect(apiMocks.syncQuickBooksOrganization).not.toHaveBeenCalled()
  })

  it('accepts a signed invoice notification for an unlinked QuickBooks realm without calling the provider', async () => {
    const secret = 'integration-qb-webhook-secret'
    vi.stubEnv('QUICKBOOKS_WEBHOOK_VERIFIER_TOKEN', secret)
    const body = JSON.stringify({
      eventNotifications: [{
        realmId: 'unlinked-test-realm',
        dataChangeEvent: { entities: [{ name: 'Invoice' }] },
      }],
    })
    const signature = crypto.createHmac('sha256', secret).update(body).digest('base64')
    const response = await quickBooksWebhookPost(new NextRequest('http://localhost/api/webhooks/quickbooks', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'intuit-signature': signature },
      body,
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ received: true })
    expect(apiMocks.syncQuickBooksOrganization).not.toHaveBeenCalled()
  })
})
