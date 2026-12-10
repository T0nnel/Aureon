'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'

export async function login(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return redirect(`/login?message=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const email = (formData.get('email') as string)?.trim()
  const password = formData.get('password') as string

  if (!email || !password) {
    return redirect('/login?tab=signup&message=Email+and+password+are+required')
  }

  if (password.length < 6) {
    return redirect('/login?tab=signup&message=Password+must+be+at+least+6+characters')
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  // Prefer Aureon-branded confirmation email via our own mailer (SMTP / Resend)
  if (supabaseUrl && serviceRoleKey) {
    const admin = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await admin.auth.admin.generateLink({
      type: 'signup',
      email,
      password,
      options: {
        redirectTo: `${appUrl}/auth/callback`,
      },
    })

    if (error) {
      return redirect(`/login?tab=signup&message=${encodeURIComponent(error.message)}`)
    }

    const tokenHash = data?.properties?.hashed_token
    const confirmUrl = tokenHash
      ? `${appUrl}/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=signup`
      : data?.properties?.action_link

    if (confirmUrl) {
      const emailResult = await sendEmail({
        to: email,
        subject: 'Confirm your Aureon account',
        text: [
          'Welcome to Aureon!',
          '',
          'Confirm your email address to activate your workspace:',
          confirmUrl,
          '',
          'If you did not create an Aureon account, you can safely ignore this email.',
        ].join('\n'),
        html: `
          <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;">
            <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#0f172a;margin-bottom:8px;">Aureon</div>
            <h1 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 12px;">Confirm your email address</h1>
            <p style="font-size:14px;line-height:1.6;color:#4b5563;margin:0 0 24px;">
              Thanks for signing up for Aureon. Click the button below to verify your email and finish setting up your receivables workspace.
            </p>
            <a href="${confirmUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;text-decoration:none;">
              Confirm my email
            </a>
            <p style="font-size:12px;line-height:1.5;color:#6b7280;margin:24px 0 0;">
              Or copy and paste this link into your browser:<br />
              <span style="word-break:break-all;color:#4f46e5;">${confirmUrl}</span>
            </p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 16px;" />
            <p style="font-size:12px;color:#9ca3af;margin:0;">
              If you didn&apos;t create an Aureon account, you can safely ignore this message.
            </p>
          </div>
        `,
      })

      if (emailResult.success) {
        return redirect(`/login?tab=signin&check_email=1&email=${encodeURIComponent(email)}`)
      }

      // If custom SMTP/Resend failed (e.g. Render free tier blocks outbound SMTP),
      // remove the unconfirmed user created by generateLink and fall back to Supabase's HTTPS mailer.
      console.warn('[signup] Custom confirmation email failed, falling back to Supabase Auth:', emailResult.error)
      if (data?.user?.id && !data.user.email_confirmed_at) {
        await admin.auth.admin.deleteUser(data.user.id).catch(() => {})
      }
    }
  }

  // Fallback to default Supabase signup if service role key is absent
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback`,
    },
  })

  if (error) {
    return redirect(`/login?tab=signup&message=${encodeURIComponent(error.message)}`)
  }

  if (!data.session) {
    return redirect(`/login?tab=signin&check_email=1&email=${encodeURIComponent(email)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
