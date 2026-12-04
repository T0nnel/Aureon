import { describe, it, expect } from 'vitest'
import crypto from 'crypto'
import { interpretPaystackEvent, addMonthsUTC } from '@/lib/paystack'
import { verifyHmacSignature } from '@/lib/webhook-verify'
import { deriveEncryptionKey } from '@/lib/integrations/key'

const ORG = '3f0c1c1e-6a53-4f0e-9d5b-0c6f2e7f1a11'

describe('interpretPaystackEvent', () => {
  it('activates on first successful charge started from our checkout', () => {
    const action = interpretPaystackEvent({
      event: 'charge.success',
      data: {
        status: 'success',
        paid_at: '2026-12-04T10:00:00.000Z',
        customer: { customer_code: 'CUS_abc' },
        metadata: { source: 'aureon', organization_id: ORG },
        plan: { plan_code: 'PLN_x' },
      },
    })
    expect(action).toMatchObject({ kind: 'activate', orgId: ORG, customerCode: 'CUS_abc' })
  })

  it('treats a plan renewal without metadata as an activation matched by customer', () => {
    const action = interpretPaystackEvent({
      event: 'charge.success',
      data: { status: 'success', customer: { customer_code: 'CUS_abc' }, plan: { plan_code: 'PLN_x' } },
    })
    expect(action).toMatchObject({ kind: 'activate', orgId: null, customerCode: 'CUS_abc' })
  })

  it('ignores one-off charges, failed charges and forged org ids', () => {
    expect(
      interpretPaystackEvent({ event: 'charge.success', data: { status: 'success', customer: { customer_code: 'C' } } }).kind,
    ).toBe('ignore')
    expect(
      interpretPaystackEvent({ event: 'charge.success', data: { status: 'failed', customer: { customer_code: 'C' }, plan: {} } }).kind,
    ).toBe('ignore')
    expect(
      interpretPaystackEvent({
        event: 'charge.success',
        data: { status: 'success', customer: { customer_code: 'C' }, metadata: { source: 'aureon', organization_id: 'not-a-uuid' } },
      }).kind,
    ).toBe('ignore')
    expect(
      interpretPaystackEvent({
        event: 'charge.success',
        data: { status: 'success', customer: { customer_code: 'C' }, metadata: { organization_id: ORG } },
      }).kind,
    ).toBe('ignore')
  })

  it('links subscription codes and next payment date', () => {
    const action = interpretPaystackEvent({
      event: 'subscription.create',
      data: { subscription_code: 'SUB_1', next_payment_date: '2027-01-04T00:00:00.000Z', customer: { customer_code: 'CUS_abc' } },
    })
    expect(action).toEqual({
      kind: 'link_subscription',
      customerCode: 'CUS_abc',
      subscriptionCode: 'SUB_1',
      nextPaymentDate: new Date('2027-01-04T00:00:00.000Z'),
    })
  })

  it('maps failures and cancellations', () => {
    const customer = { customer_code: 'CUS_abc' }
    expect(interpretPaystackEvent({ event: 'invoice.payment_failed', data: { customer } }).kind).toBe('past_due')
    expect(interpretPaystackEvent({ event: 'subscription.disable', data: { customer } }).kind).toBe('cancelled')
    expect(interpretPaystackEvent({ event: 'subscription.not_renew', data: { customer } }).kind).toBe('cancelled')
  })

  it('ignores unknown or malformed payloads', () => {
    expect(interpretPaystackEvent({ event: 'transfer.success', data: {} }).kind).toBe('ignore')
    expect(interpretPaystackEvent(null).kind).toBe('ignore')
    expect(interpretPaystackEvent({ event: 'charge.success' }).kind).toBe('ignore')
  })
})

describe('addMonthsUTC', () => {
  it('adds one month', () => {
    expect(addMonthsUTC(new Date('2026-12-04T10:00:00Z'), 1).toISOString()).toBe('2027-01-04T10:00:00.000Z')
  })
  it('clamps to the end of shorter months', () => {
    expect(addMonthsUTC(new Date('2027-01-31T00:00:00Z'), 1).toISOString()).toBe('2027-02-28T00:00:00.000Z')
  })
})

describe('Paystack webhook signature (HMAC-SHA512)', () => {
  const secret = 'sk_test_secret'
  const body = JSON.stringify({ event: 'charge.success', data: {} })
  const good = crypto.createHmac('sha512', secret).update(body).digest('hex')

  it('accepts a valid signature', () => {
    expect(verifyHmacSignature({ payload: body, signature: good, secret, algorithm: 'sha512' })).toBe(true)
  })
  it('rejects tampered bodies, wrong secrets and the sha256 default', () => {
    expect(verifyHmacSignature({ payload: body + ' ', signature: good, secret, algorithm: 'sha512' })).toBe(false)
    expect(verifyHmacSignature({ payload: body, signature: good, secret: 'other', algorithm: 'sha512' })).toBe(false)
    expect(verifyHmacSignature({ payload: body, signature: good, secret })).toBe(false)
    expect(verifyHmacSignature({ payload: body, signature: good, secret: undefined, algorithm: 'sha512' })).toBe(false)
  })
})

describe('deriveEncryptionKey', () => {
  it('keeps an exact 32-byte key unchanged (backwards compatible)', () => {
    const raw = 'abcdefghijklmnopqrstuvwxyz123456'
    expect(deriveEncryptionKey(raw).toString()).toBe(raw)
  })
  it('derives a stable 32-byte key from any other secret', () => {
    const a = deriveEncryptionKey('Zm9vYmFyYmF6cXV4LWdlbmVyYXRlZC1ieS1yZW5kZXI=')
    expect(a.length).toBe(32)
    expect(deriveEncryptionKey('Zm9vYmFyYmF6cXV4LWdlbmVyYXRlZC1ieS1yZW5kZXI=').equals(a)).toBe(true)
  })
})
