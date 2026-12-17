import { login, signup } from './actions'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { SubmitButton } from '@/components/ui/submit-button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ThemeToggle } from '@/components/theme-toggle'
import { ShieldCheck, MailCheck, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { DynamicBackground } from '@/components/landing/dynamic-background'
import { BackButton } from '@/components/ui/back-button'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; tab?: string; check_email?: string; email?: string; confirmed?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) return redirect('/dashboard')

  const params = await searchParams
  const message = params?.message
  const tab = params?.tab ?? 'signin'
  const checkEmail = params?.check_email === '1'
  const pendingEmail = params?.email
  const confirmed = params?.confirmed === '1'
  
  const isSignIn = tab === 'signin'

  return (
    <div className="relative flex min-h-dvh text-foreground bg-background overflow-hidden selection:bg-primary/20 selection:text-primary">
      <DynamicBackground />

      {/* Top bar */}
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:top-6 sm:left-6 sm:right-6 z-50 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto">
          <BackButton href="/" />
        </div>
        <div className="pointer-events-auto">
          <ThemeToggle />
        </div>
      </div>

      <div className={`flex w-full flex-col lg:flex-row transition-all duration-700 ease-in-out ${isSignIn ? 'lg:flex-row' : 'lg:flex-row-reverse'}`}>
        
        {/* Quote Section (Left on Sign In, Right on Sign Up) */}
        <div className="hidden lg:flex flex-1 relative flex-col justify-center px-12 lg:px-24 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-slate-50 border-border/30">
          <div className="max-w-xl mx-auto space-y-8 relative z-10">
            <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.2] text-white">
              Let AI handle the busywork, so you can focus on{' '}
              <span 
                className="inline-block bg-clip-text text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(to right, #818cf8, #c084fc, #f472b6, #fb923c)'
                }}
              >
                growing your business.
              </span>
            </h2>
            <p className="text-lg text-slate-300 leading-relaxed">
              Aureon monitors your cash flow, identifies payment risks, and automatically drafts intelligent follow-ups for your approval.
            </p>
          </div>
        </div>

        {/* Form Section (Right on Sign In, Left on Sign Up) */}
        <div className="flex-1 flex flex-col justify-center items-center px-5 pb-10 pt-20 sm:p-8 sm:pt-20 lg:p-12 relative z-10 bg-background lg:border-x border-border/60 lg:shadow-2xl">
          <div className="w-full max-w-sm space-y-8">
            <div className="text-center space-y-2">
              <Image 
                src="/aureon-logo.png" 
                alt="Aureon Logo" 
                width={455} 
                height={112} 
                className="mx-auto h-6 w-auto object-contain mb-4"
              />
              <h1 className="text-2xl font-extrabold tracking-tight">
                {isSignIn ? 'Welcome back' : 'Create your workspace'}
              </h1>
              <p className="text-sm text-muted-foreground">
                {isSignIn ? 'Sign in to your Aureon account' : 'Join Aureon and deploy Nova'}
              </p>
            </div>

            {checkEmail && (
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-foreground text-xs space-y-1.5 shadow-sm">
                <div className="flex items-center gap-2 font-semibold text-sm text-primary">
                  <MailCheck className="h-4 w-4 shrink-0" />
                  <span>Confirm your email address</span>
                </div>
                <p className="text-muted-foreground leading-relaxed">
                  We sent a confirmation link{pendingEmail ? ` to ${pendingEmail}` : ''}. Click the link in your inbox, then sign in below.
                </p>
              </div>
            )}

            {confirmed && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs space-y-1 shadow-sm">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Email confirmed!</span>
                </div>
                <p className="opacity-90">Your account is verified. You can sign in below.</p>
              </div>
            )}

            {message && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs text-center">
                {decodeURIComponent(message)}
              </div>
            )}

            <form className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="founder@youragency.com"
                  autoComplete="email"
                  required
                  className="h-11 bg-background/50"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password {!isSignIn && <span className="text-muted-foreground font-normal">(min 6 chars)</span>}</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder={isSignIn ? "••••••••" : "At least 6 characters"}
                  autoComplete={isSignIn ? "current-password" : "new-password"}
                  required
                  minLength={!isSignIn ? 6 : undefined}
                  className="h-11 bg-background/50"
                />
              </div>

              <SubmitButton
                formAction={isSignIn ? login : signup}
                pendingText={isSignIn ? 'Signing in...' : 'Creating account...'}
                className="w-full h-11 font-semibold text-base shadow-lg shadow-primary/20"
              >
                {isSignIn ? 'Sign In' : 'Create Account'}
              </SubmitButton>
            </form>

            <div className="text-center mt-6">
              <p className="text-sm text-muted-foreground">
                {isSignIn ? "Don't have an account? " : "Already have an account? "}
                <Link href={isSignIn ? "/login?tab=signup" : "/login?tab=signin"} className="font-semibold text-primary hover:underline transition-all">
                  {isSignIn ? "Sign up" : "Sign in"}
                </Link>
              </p>
            </div>

            {!isSignIn && (
              <div className="mt-8 flex items-center justify-center gap-1.5 text-xs text-muted-foreground border-t border-border/40 pt-6">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Tenant-isolated workspace · Data encrypted at rest
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
