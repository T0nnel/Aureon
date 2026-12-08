import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const origin = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/$/, '')

  if (!code) {
    return NextResponse.redirect(`${origin}/login?message=${encodeURIComponent('Missing confirmation code')}`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(`${origin}/login?message=${encodeURIComponent(error.message)}`)
  }

  // Sign out so the user lands back on /login with a clear confirmed banner
  await supabase.auth.signOut()
  return NextResponse.redirect(`${origin}/login?confirmed=1`)
}
