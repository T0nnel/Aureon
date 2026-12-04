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

interface SmtpConfig {
  host: string
  port: number
  user: string
  pass: string
  from: string
}

/** SMTP is used when SMTP_USER + SMTP_PASS are set (defaults target Gmail). */
function getSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER
  const rawPass = process.env.SMTP_PASS
  if (!user || !rawPass) return null
  return {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 465,
    user,
    // Google shows app passwords in groups separated by spaces; the spaces are not part of the password.
    pass: rawPass.replace(/\s+/g, ''),
    from: process.env.SMTP_FROM || `Aureon <${user}>`,
  }
}

async function sendViaSmtp(cfg: SmtpConfig, args: SendEmailArgs): Promise<SendEmailResult> {
  try {
    const nodemailer = await import('nodemailer')
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10_000,
      socketTimeout: 15_000,
    })
    await transport.sendMail({
      from: cfg.from,
      to: args.to,
      subject: args.subject,
      text: args.text,
      ...(args.html ? { html: args.html } : {}),
    })
    return { success: true }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown SMTP error'
    console.error('[email] Failed to send via SMTP:', message)
    return { success: false, error: message }
  }
}

export async function sendEmail(args: SendEmailArgs): Promise<SendEmailResult> {

  if (isDemoMode()) {
    console.log(`[email] DEMO MODE: simulated send to ${args.to} — "${args.subject}"`)
    return { success: true, simulated: true }
  }

  if (!args.to) {
    return { success: false, error: 'Recipient email address is missing' }
  }

  const smtp = getSmtpConfig()
  if (smtp) return sendViaSmtp(smtp, args)

  if (!process.env.RESEND_API_KEY) {
    return { success: false, error: 'No email provider configured: set SMTP_USER/SMTP_PASS or RESEND_API_KEY' }
  }

  // Resend only delivers from a domain you have verified. Refuse to guess one.
  const from = process.env.RESEND_FROM_EMAIL
  if (!from) {
    return {
      success: false,
      error: 'RESEND_FROM_EMAIL is not configured (use an address on a domain verified in Resend)',
    }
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
