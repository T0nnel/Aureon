import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const sendMail = vi.hoisted(() => vi.fn())
const createTransport = vi.hoisted(() => vi.fn(() => ({ sendMail })))
vi.mock('nodemailer', () => ({ createTransport, default: { createTransport } }))

import { sendEmail } from '@/lib/email'

describe('sendEmail via SMTP', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '')
    vi.stubEnv('RESEND_API_KEY', '')
    vi.stubEnv('SMTP_USER', 'sender@gmail.com')
    vi.stubEnv('SMTP_PASS', 'abcd efgh ijkl mnop')
    sendMail.mockReset()
    createTransport.mockClear()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('uses Gmail defaults and strips spaces from the app password', async () => {
    sendMail.mockResolvedValue({})
    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })

    expect(result.success).toBe(true)
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user: 'sender@gmail.com', pass: 'abcdefghijklmnop' },
      }),
    )
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'Aureon <sender@gmail.com>', to: 'a@b.com', subject: 's' }),
    )
  })

  it('returns failure instead of throwing when SMTP rejects', async () => {
    sendMail.mockRejectedValue(new Error('Invalid login'))
    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })
    expect(result).toEqual({ success: false, error: 'Invalid login' })
  })

  it('reports clearly when no provider is configured', async () => {
    vi.stubEnv('SMTP_USER', '')
    vi.stubEnv('SMTP_PASS', '')
    const result = await sendEmail({ to: 'a@b.com', subject: 's', text: 't' })
    expect(result.success).toBe(false)
    expect(result.error).toMatch(/No email provider configured/)
  })
})
