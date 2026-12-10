import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import type { EmailOtpType } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const origin = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, '')

  const supabase = await createClient()

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    })
    if (error) {
      return NextResponse.redirect(`${origin}/login?message=${encodeURIComponent(error.message)}`)
    }
    await supabase.auth.signOut()
    return NextResponse.redirect(`${origin}/login?confirmed=1`)
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return NextResponse.redirect(`${origin}/login?message=${encodeURIComponent(error.message)}`)
    }
    await supabase.auth.signOut()
    return NextResponse.redirect(`${origin}/login?confirmed=1`)
  }

  return NextResponse.redirect(`${origin}/login?message=${encodeURIComponent('Missing confirmation code')}`)
}
