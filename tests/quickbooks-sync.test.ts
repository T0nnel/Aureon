import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  update: vi.fn(),
  refreshQuickBooksToken: vi.fn(),
  decryptToken: vi.fn(),
  encryptToken: vi.fn(),
  updateSets: [] as Array<Record<string, unknown>>,
}))

vi.mock('@/db', () => ({
  db: {
    query: { integrations: { findFirst: mocks.findFirst } },
    update: mocks.update,
  },
}))

vi.mock('@/lib/integrations/providers/quickbooks', () => ({
  QuickBooksProvider: vi.fn(),
  refreshQuickBooksToken: mocks.refreshQuickBooksToken,
}))

vi.mock('@/lib/integrations/crypto', () => ({
  decryptToken: mocks.decryptToken,
  encryptToken: mocks.encryptToken,
}))

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))

import { syncQuickBooksOrganization } from '@/lib/integrations/sync/quickbooks-sync'

describe('syncQuickBooksOrganization token failure state', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.updateSets.length = 0
    mocks.findFirst.mockResolvedValue({
      id: 'integration-1',
      accessTokenEncrypted: 'encrypted-access',
      refreshTokenEncrypted: 'encrypted-refresh',
      externalAccountId: 'sandbox-realm',
      tokenExpiresAt: new Date(Date.now() - 60_000),
    })
    mocks.decryptToken.mockImplementation((value: string) => value)
    mocks.refreshQuickBooksToken.mockRejectedValue(new Error('Intuit refresh rejected'))
    mocks.update.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => {
        mocks.updateSets.push(values)
        return { where: vi.fn().mockResolvedValue([]) }
      },
    }))
  })

  it('keeps the integration expired and records the refresh error', async () => {
    await expect(syncQuickBooksOrganization('org-1')).rejects.toThrow(
      'Failed to refresh QuickBooks token. Integration expired.',
    )

    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(mocks.updateSets[0]).toMatchObject({
      status: 'expired',
      lastSyncStatus: 'error',
      lastSyncError: 'Failed to refresh QuickBooks token. Integration expired.',
    })
  })
})
