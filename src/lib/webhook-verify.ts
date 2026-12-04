import crypto from 'crypto'

/**
 * Shared HMAC webhook signature verification.
 *
 * Both providers (Lemon Squeezy: hex digest, Intuit: base64 digest) sign the
 * raw request body with HMAC-SHA256. Comparison is timing-safe and both
 * buffers are length-checked first to avoid `timingSafeEqual` throwing.
 */
export function verifyHmacSignature(args: {
  payload: string
  signature: string
  secret: string | undefined
  encoding?: 'hex' | 'base64'
  /** Defaults to sha256 (Lemon Squeezy, Intuit). Paystack signs with sha512. */
  algorithm?: 'sha256' | 'sha512'
}): boolean {
  const { payload, signature, secret, encoding = 'hex', algorithm = 'sha256' } = args

  if (!secret || !signature) return false

  const digest = crypto.createHmac(algorithm, secret).update(payload).digest(encoding)

  const digestBuffer = Buffer.from(digest, 'utf8')
  const signatureBuffer = Buffer.from(signature, 'utf8')

  if (digestBuffer.length !== signatureBuffer.length) return false
  return crypto.timingSafeEqual(digestBuffer, signatureBuffer)
}
