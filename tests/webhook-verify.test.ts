import { describe, it, expect } from 'vitest'
import crypto from 'crypto'
import { verifyHmacSignature } from '@/lib/webhook-verify'

const SECRET = 'whsec_test_secret'
const PAYLOAD = JSON.stringify({ meta: { event_name: 'order_created' }, data: { id: '123' } })

function sign(payload: string, secret: string, encoding: 'hex' | 'base64' = 'hex') {
  return crypto.createHmac('sha256', secret).update(payload).digest(encoding)
}

describe('verifyHmacSignature', () => {
  it('accepts a valid hex signature (Lemon Squeezy style)', () => {
    expect(
      verifyHmacSignature({ payload: PAYLOAD, signature: sign(PAYLOAD, SECRET), secret: SECRET }),
    ).toBe(true)
  })

  it('accepts a valid base64 signature (Intuit style)', () => {
    expect(
      verifyHmacSignature({
        payload: PAYLOAD,
        signature: sign(PAYLOAD, SECRET, 'base64'),
        secret: SECRET,
        encoding: 'base64',
      }),
    ).toBe(true)
  })

  it('rejects a signature made with the wrong secret', () => {
    expect(
      verifyHmacSignature({ payload: PAYLOAD, signature: sign(PAYLOAD, 'other'), secret: SECRET }),
    ).toBe(false)
  })

  it('rejects a tampered payload', () => {
    const signature = sign(PAYLOAD, SECRET)
    const tampered = PAYLOAD.replace('123', '456')
    expect(verifyHmacSignature({ payload: tampered, signature, secret: SECRET })).toBe(false)
  })

  it('rejects when the secret is missing', () => {
    expect(
      verifyHmacSignature({ payload: PAYLOAD, signature: sign(PAYLOAD, SECRET), secret: undefined }),
    ).toBe(false)
  })

  it('rejects an empty signature without throwing', () => {
    expect(verifyHmacSignature({ payload: PAYLOAD, signature: '', secret: SECRET })).toBe(false)
  })

  it('rejects a too-short signature without throwing on timingSafeEqual', () => {
    expect(verifyHmacSignature({ payload: PAYLOAD, signature: 'abc', secret: SECRET })).toBe(false)
  })

  it('rejects a hex signature checked as base64 (encoding mismatch)', () => {
    expect(
      verifyHmacSignature({
        payload: PAYLOAD,
        signature: sign(PAYLOAD, SECRET, 'hex'),
        secret: SECRET,
        encoding: 'base64',
      }),
    ).toBe(false)
  })
})
