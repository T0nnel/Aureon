/**
 * Shared email sending via Resend.
 *
 * Every code path that claims to have "sent" an email must go through this
 * module so a missing API key or provider error can never be silently
 * swallowed (e.g. marking an invoice as `sent` without delivering anything).
 */

export interface SendEmailArgs {
  to: string
  subject: string
  text: string
  html?: string
}

export interface SendEmailResult {
  success: boolean
  /** Populated when success is false. */
  error?: string
  /** True when NEXT_PUBLIC_DEMO_MODE simulated the send. */
  simulated?: boolean
}

export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true'
}

export async function sendEmail(args: SendEmailArgs): Promise<SendEmailResult> {

  if (isDemoMode()) {
    console.log(`[email] DEMO MODE: simulated send to ${args.to} — "${args.subject}"`)
    return { success: true, simulated: true }
  }

  if (!process.env.RESEND_API_KEY) {
    return { success: false, error: 'RESEND_API_KEY is not configured' }
  }

  // Resend only delivers from a domain you have verified. Refuse to guess one.
  const from = process.env.RESEND_FROM_EMAIL
  if (!from) {
    return {
      success: false,
      error: 'RESEND_FROM_EMAIL is not configured (use an address on a domain verified in Resend)',
    }
  }

  if (!args.to) {
    return { success: false, error: 'Recipient email address is missing' }
  }

  try {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)

    const { error } = await resend.emails.send({
      from,
      to: args.to,
      subject: args.subject,
      text: args.text,
      ...(args.html ? { html: args.html } : {}),
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown network error'
    console.error('[email] Failed to send via Resend:', err)
    return { success: false, error: message }
  }
}
