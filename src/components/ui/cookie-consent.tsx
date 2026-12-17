'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'

export function CookieConsent() {
  const [show, setShow] = useState(false)
  // The dashboard has a fixed bottom tab bar on mobile; keep the banner above it.
  const inDashboard = usePathname()?.startsWith('/dashboard') ?? false

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent')
    if (!consent) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(true)
    }
  }, [])

  const accept = () => {
    localStorage.setItem('cookie-consent', 'true')
    setShow(false)
  }

  if (!show) return null

  return (
    <div
      className={`pointer-events-none fixed left-0 right-0 z-50 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-in fade-in slide-in-from-bottom-8 duration-300 sm:p-4 ${inDashboard ? 'bottom-16 md:bottom-0' : 'bottom-0'}`}
    >
      <div className="pointer-events-auto flex w-full max-w-2xl flex-col items-center gap-3 rounded-xl border border-border/60 bg-card/90 p-4 shadow-xl backdrop-blur-md sm:flex-row sm:gap-4 md:p-6">
        <div className="flex-1 text-center text-sm text-muted-foreground sm:text-left">
          <p>
            We use cookies to ensure you get the best experience on Aureon. By continuing to use our site, you agree to our{' '}
            <a href="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</a>.
          </p>
        </div>
        <div className="w-full shrink-0 sm:w-auto">
          <Button onClick={accept} size="sm" className="w-full px-8 sm:w-auto">
            Got it
          </Button>
        </div>
      </div>
    </div>
  )
}
