import { NextRequest, NextResponse } from 'next/server'
import { sendEmail } from '@/lib/email'
import { SALES_EMAIL } from '@/lib/launch-flags'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim().replace(/[\r\n]+/g, ' ').slice(0, 120) : ''
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : ''
    const company = typeof body?.company === 'string' ? body.company.trim().replace(/[\r\n]+/g, ' ').slice(0, 120) : ''
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 2000) : ''

    if (!name || !email || !EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: 'Please provide your name and a valid email address.' },
        { status: 400 }
      )
    }

    const emailRes = await sendEmail({
      to: SALES_EMAIL,
      subject: `Aureon Demo Request from ${name}${company ? ` (${company})` : ''}`,
      text: [
        'New Aureon Demo Request',
        '-----------------------',
        `Name: ${name}`,
        `Email: ${email}`,
        `Company: ${company || '—'}`,
        `Notes: ${notes || '—'}`,
      ].join('\n'),
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#111827;">New Aureon Demo Request</h2>
          <p style="margin:0 0 16px;color:#4b5563;font-size:14px;">Someone requested a personalized walkthrough of Aureon.</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 0;color:#6b7280;width:100px;">Name</td><td style="padding:6px 0;font-weight:600;color:#111827;">${escapeHtml(name)}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280;">Email</td><td style="padding:6px 0;"><a href="mailto:${escapeHtml(email)}" style="color:#4f46e5;">${escapeHtml(email)}</a></td></tr>
            <tr><td style="padding:6px 0;color:#6b7280;">Company</td><td style="padding:6px 0;color:#111827;">${escapeHtml(company || '—')}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280;vertical-align:top;">Notes</td><td style="padding:6px 0;color:#111827;white-space:pre-wrap;">${escapeHtml(notes || '—')}</td></tr>
          </table>
        </div>
      `,
    })

    if (!emailRes.success) {
      return NextResponse.json(
        { error: emailRes.error || 'Could not send demo request email.' },
        { status: 502 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[demo-request] Error:', err)
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 })
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
