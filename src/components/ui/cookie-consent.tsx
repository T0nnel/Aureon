'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'

export function CookieConsent() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent')
    if (!consent) {
      setShow(true)
    }
  }, [])

  const accept = () => {
    localStorage.setItem('cookie-consent', 'true')
    setShow(false)
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-0 left-0 right-0 p-4 z-50 pointer-events-none flex justify-center"
        >
          <div className="bg-card/90 backdrop-blur-md border border-border/60 shadow-xl rounded-xl p-4 md:p-6 max-w-2xl w-full flex flex-col sm:flex-row items-center gap-4 pointer-events-auto">
            <div className="flex-1 text-sm text-muted-foreground text-center sm:text-left">
              <p>
                We use cookies to ensure you get the best experience on Aureon. By continuing to use our site, you agree to our{' '}
                <a href="/privacy" className="text-primary hover:underline font-medium">Privacy Policy</a>.
              </p>
            </div>
            <div className="shrink-0">
              <Button onClick={accept} size="sm" className="w-full sm:w-auto px-8">
                Got it
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
