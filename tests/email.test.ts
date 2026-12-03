import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock the Resend SDK — email.ts imports it dynamically inside sendEmail.
const sendMock = vi.hoisted(() => vi.fn())
vi.mock('resend', () => ({
  Resend: vi.fn(function ResendMock() {
    return { emails: { send: sendMock } }
  }),
}))

import { sendEmail, isDemoMode } from '@/lib/email'

describe('sendEmail', () => {
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_test_key')
    vi.stubEnv('RESEND_FROM_EMAIL', 'billing@test.dev')
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '')
    sendMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('refuses to send when RESEND_FROM_EMAIL is not configured', async () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '')

    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(false)
    expect(result.error).toMatch(/RESEND_FROM_EMAIL/)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('sends via Resend and returns success on acceptance', async () => {
    sendMock.mockResolvedValue({ error: null })

    const result = await sendEmail({ to: 'a@b.com', subject: 'Invoice #1', text: 'hello' })

    expect(result.success).toBe(true)
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'billing@test.dev',
        to: 'a@b.com',
        subject: 'Invoice #1',
        text: 'hello',
      }),
    )
  })

  it('returns failure when Resend reports an error (never throws)', async () => {
    sendMock.mockResolvedValue({ error: { message: 'invalid from address' } })

    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(false)
    expect(result.error).toContain('invalid from address')
  })

  it('returns failure when Resend throws (network error, never throws)', async () => {
    sendMock.mockRejectedValue(new Error('fetch failed'))

    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('fetch failed')
  })

  it('fails fast when RESEND_API_KEY is missing outside demo mode', async () => {
    vi.stubEnv('RESEND_API_KEY', '')

    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(false)
    expect(result.error).toContain('RESEND_API_KEY')
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('fails fast when the recipient is empty', async () => {
    const result = await sendEmail({ to: '', subject: 's', text: 't' })

    expect(result.success).toBe(false)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('simulates in demo mode without touching Resend', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true')

    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(true)
    expect(result.simulated).toBe(true)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('omits html when not provided', async () => {
    sendMock.mockResolvedValue({ error: null })

    await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(sendMock.mock.calls[0][0]).not.toHaveProperty('html')
  })
})

describe('isDemoMode', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is true only when NEXT_PUBLIC_DEMO_MODE is the string "true"', () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true')
    expect(isDemoMode()).toBe(true)

    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'false')
    expect(isDemoMode()).toBe(false)

    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '')
    expect(isDemoMode()).toBe(false)
  })
})
