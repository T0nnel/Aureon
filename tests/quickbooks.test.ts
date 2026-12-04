import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { QuickBooksProvider, QuickBooksApiError, parseFault } from '@/lib/integrations/providers/quickbooks'
import {
  sanitizeEndpoints,
  FALLBACK_ENDPOINTS,
  refreshQuickBooksToken,
  IntuitAuthError,
} from '@/lib/integrations/intuit'

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

const customer = (i: number) => ({
  Id: String(i),
  DisplayName: `C${i}`,
  Active: true,
  MetaData: { LastUpdatedTime: '2026-12-01T00:00:00Z' },
})

describe('QuickBooksProvider', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'sandbox')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('reads every page (QuickBooks caps a plain query at 100 rows)', async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => customer(i))
    const page2 = Array.from({ length: 5 }, (_, i) => customer(1000 + i))
    fetchMock
      .mockResolvedValueOnce(json({ QueryResponse: { Customer: page1 } }))
      .mockResolvedValueOnce(json({ QueryResponse: { Customer: page2 } }))

    const customers = await new QuickBooksProvider('tok', '123').getCustomers()

    expect(customers).toHaveLength(1005)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(decodeURIComponent(fetchMock.mock.calls[0][0])).toContain('STARTPOSITION 1 MAXRESULTS 1000')
    expect(decodeURIComponent(fetchMock.mock.calls[1][0])).toContain('STARTPOSITION 1001 MAXRESULTS 1000')
    expect(fetchMock.mock.calls[0][0]).toContain('minorversion=75')
    expect(fetchMock.mock.calls[0][0]).toContain('sandbox-quickbooks.api.intuit.com')
  })

  it('uses the production host only when QUICKBOOKS_ENVIRONMENT=production', async () => {
    vi.stubEnv('QUICKBOOKS_ENVIRONMENT', 'production')
    fetchMock.mockResolvedValueOnce(json({ CompanyInfo: { CompanyName: 'X' } }))
    await new QuickBooksProvider('tok', '123').getCompanyInfo()
    expect(fetchMock.mock.calls[0][0]).toContain('https://quickbooks.api.intuit.com/')
  })

  it('captures intuit_tid and fault details from validation errors (HTTP 400)', async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        { Fault: { Error: [{ Message: 'Duplicate Document Number', Detail: 'dup', code: '6140' }], type: 'ValidationFault' } },
        400,
        { intuit_tid: 'tid-123' },
      ),
    )
    const err = await new QuickBooksProvider('tok', '123').createInvoice({}).catch((e) => e)

    expect(err).toBeInstanceOf(QuickBooksApiError)
    expect(err.status).toBe(400)
    expect(err.intuitTid).toBe('tid-123')
    expect(err.faultCode).toBe('6140')
    expect(err.message).toContain('tid-123')
    expect(err.isAuthError).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1) // validation errors are never retried
  })

  it('flags HTTP 401 as an auth error so the caller can refresh and retry', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ fault: { error: [{ message: 'message=AuthenticationFailed; errorCode=003200; statusCode=401' }], type: 'AUTHENTICATION' } }, 401, {
        intuit_tid: 't401',
      }),
    )
    const err = await new QuickBooksProvider('tok', '123').getCompanyInfo().catch((e) => e)
    expect(err.isAuthError).toBe(true)
    expect(err.intuitTid).toBe('t401')
  })

  it('retries throttling (429) and then succeeds', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '0.001' } }))
      .mockResolvedValueOnce(json({ CompanyInfo: { CompanyName: 'Acme' } }))
    const info = await new QuickBooksProvider('tok', '123').getCompanyInfo()
    expect(info.CompanyName).toBe('Acme')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('never retries a write after a 5xx (could create a duplicate invoice)', async () => {
    fetchMock.mockResolvedValue(json({ Fault: { Error: [{ Message: 'boom' }] } }, 500))
    const err = await new QuickBooksProvider('tok', '123').createInvoice({}).catch((e) => e)
    expect(err.status).toBe(500)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('retries reads after a 5xx', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 503, headers: { 'retry-after': '0.001' } }))
      .mockResolvedValueOnce(json({ CompanyInfo: { CompanyName: 'Acme' } }))
    await new QuickBooksProvider('tok', '123').getCompanyInfo()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('handles invoices without a due date', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        QueryResponse: {
          Invoice: [{ Id: '1', TxnDate: '2026-11-01', TotalAmt: '10.50', Balance: '10.50', CustomerRef: { value: '9' }, MetaData: { LastUpdatedTime: '2026-11-02T00:00:00Z' } }],
        },
      }),
    )
    const [inv] = await new QuickBooksProvider('tok', '123').getInvoices()
    expect(Number.isNaN(inv.dueDate.getTime())).toBe(false)
    expect(inv.amount).toBe(1050)
  })
})

describe('parseFault', () => {
  it('returns empty details for non-JSON bodies', () => {
    expect(parseFault('<html>oops</html>')).toEqual({})
  })
})

describe('Intuit discovery document handling', () => {
  it('accepts https intuit.com endpoints', () => {
    const good = {
      authorization_endpoint: 'https://appcenter.intuit.com/connect/oauth2',
      token_endpoint: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',
      revocation_endpoint: 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke',
    }
    expect(sanitizeEndpoints(good)).toEqual(good)
  })

  it('rejects non-intuit or non-https endpoints and falls back', () => {
    const out = sanitizeEndpoints({
      authorization_endpoint: 'https://evil.example.com/oauth',
      token_endpoint: 'http://oauth.platform.intuit.com/token',
      revocation_endpoint: 'https://intuit.com.evil.io/revoke',
    })
    expect(out).toEqual(FALLBACK_ENDPOINTS)
  })

  it('survives garbage input', () => {
    expect(sanitizeEndpoints(null)).toEqual(FALLBACK_ENDPOINTS)
    expect(sanitizeEndpoints('nope')).toEqual(FALLBACK_ENDPOINTS)
  })
})

describe('refreshQuickBooksToken error classification', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('QUICKBOOKS_CLIENT_ID', 'id')
    vi.stubEnv('QUICKBOOKS_CLIENT_SECRET', 'secret')
    // First call is the discovery document: make it fail so the fallback endpoints are used.
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes('.well-known') ? new Response('', { status: 404 }) : fetchMock.getMockImplementation()!.length ? new Response('') : new Response(''),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const withTokenResponse = (res: () => Response) =>
    fetchMock.mockImplementation(async (url: string) => (String(url).includes('.well-known') ? new Response('', { status: 404 }) : res()))

  it('treats invalid_grant (expired/revoked refresh token) as permanent: customer must reconnect', async () => {
    withTokenResponse(() => json({ error: 'invalid_grant' }, 400, { intuit_tid: 'tg' }))
    const err = await refreshQuickBooksToken('r').catch((e) => e)
    expect(err).toBeInstanceOf(IntuitAuthError)
    expect(err.permanent).toBe(true)
    expect(err.code).toBe('invalid_grant')
    expect(err.intuitTid).toBe('tg')
  })

  it('treats server errors as transient: keep the connection and retry next run', async () => {
    withTokenResponse(() => json({}, 503))
    const err = await refreshQuickBooksToken('r').catch((e) => e)
    expect(err.permanent).toBe(false)
  })

  it('treats bad client credentials as a config problem, not an expired customer', async () => {
    withTokenResponse(() => json({ error: 'invalid_client' }, 401))
    const err = await refreshQuickBooksToken('r').catch((e) => e)
    expect(err.permanent).toBe(false)
  })

  it('returns tokens on success and sends rotated-token grant', async () => {
    withTokenResponse(() => json({ access_token: 'a', refresh_token: 'r2', expires_in: 3600 }))
    const out = await refreshQuickBooksToken('r1')
    expect(out.refresh_token).toBe('r2')
    const tokenCall = fetchMock.mock.calls.find((c) => !String(c[0]).includes('.well-known'))!
    expect(String(tokenCall[1].body)).toContain('grant_type=refresh_token')
  })
})
