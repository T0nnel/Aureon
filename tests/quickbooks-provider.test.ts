import { afterEach, describe, expect, it, vi } from 'vitest'
import { getQuickBooksEnvironment, QuickBooksProvider } from '@/lib/integrations/providers/quickbooks'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('QuickBooks environment selection', () => {
  it('defaults to sandbox when unset', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', '')
    expect(getQuickBooksEnvironment()).toBe('sandbox')
  })

  it('accepts only explicit sandbox or production values', () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'production')
    expect(getQuickBooksEnvironment()).toBe('production')
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'prod')
    expect(() => getQuickBooksEnvironment()).toThrow(/must be either "sandbox" or "production"/)
  })

  it('uses the sandbox company API host for sandbox requests', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ CompanyInfo: { CompanyName: 'Sandbox Co' } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    await provider.getCompanyInfo()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://sandbox-quickbooks.api.intuit.com/v3/company/realm-1/companyinfo/realm-1'),
      expect.any(Object),
    )
  })

  it('uses the production host only for an explicit production setting', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'production')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ CompanyInfo: { CompanyName: 'Production Co' } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    await provider.getCompanyInfo()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://quickbooks.api.intuit.com/v3/company/realm-1/companyinfo/realm-1'),
      expect.any(Object),
    )
  })
})

describe('QuickBooks query pagination', () => {
  it('fetches customer records until a short page is returned', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    const firstPage = Array.from({ length: 1000 }, (_, index) => ({
      Id: String(index + 1),
      DisplayName: `Customer ${index + 1}`,
      Active: true,
      MetaData: { LastUpdatedTime: '2026-01-01T00:00:00Z' },
    }))
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ QueryResponse: { Customer: firstPage } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          QueryResponse: {
            Customer: [{
              Id: '1001',
              DisplayName: 'Customer 1001',
              Active: true,
              MetaData: { LastUpdatedTime: '2026-01-01T00:00:00Z' },
            }],
          },
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    const customers = await provider.getCustomers()

    expect(customers).toHaveLength(1001)
    expect(customers.at(-1)?.externalId).toBe('1001')
    const firstQuery = new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('query')
    const secondQuery = new URL(String(fetchMock.mock.calls[1][0])).searchParams.get('query')
    expect(firstQuery).toContain('STARTPOSITION 1 MAXRESULTS 1000')
    expect(secondQuery).toContain('STARTPOSITION 1001 MAXRESULTS 1000')
  })

  it('paginates invoice results as well as customers', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    const invoice = {
      Id: 'inv-1',
      DocNumber: 'INV-1',
      Balance: '25.00',
      DueDate: '2026-12-31',
      TotalAmt: '25.00',
      CurrencyRef: { value: 'USD' },
      CustomerRef: { value: 'cust-1' },
      TxnDate: '2026-11-01',
      MetaData: { LastUpdatedTime: '2026-11-01T00:00:00Z' },
    }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ QueryResponse: { Invoice: [invoice] } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    const invoices = await provider.getInvoices()

    expect(invoices).toHaveLength(1)
    const query = new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('query')
    expect(query).toContain('SELECT * FROM Invoice STARTPOSITION 1 MAXRESULTS 1000')
  })
})

describe('QuickBooks invoice create idempotency', () => {
  it('sends the caller-provided stable request ID with invoice creation', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ Invoice: { Id: 'qb-invoice-1' } }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    const invoice = await provider.createInvoice({ DocNumber: 'INV-1001' }, 'invoice-local-uuid-1')

    expect(invoice.Id).toBe('qb-invoice-1')
    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]))
    expect(requestUrl.searchParams.get('requestid')).toBe('invoice-local-uuid-1')
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' })
  })

  it('rejects invalid request IDs before contacting QuickBooks', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const provider = new QuickBooksProvider('access-token', 'realm-1')
    await expect(provider.createInvoice({}, 'bad request id')).rejects.toThrow(/request ID/)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
