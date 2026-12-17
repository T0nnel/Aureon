'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { isTrackedPath, OPT_OUT_KEY } from '@/lib/analytics-paths'

/**
 * Sends one lightweight, cookieless beacon per public page view.
 * Skips: non-public routes, Do Not Track / Global Privacy Control, and browsers the owner
 * has excluded from the Visitors page. Renders nothing.
 */
export function VisitorTracker() {
  const pathname = usePathname()
  const lastPath = useRef<string | null>(null)
  const sentFirst = useRef(false)

  useEffect(() => {
    if (!pathname || pathname === lastPath.current || !isTrackedPath(pathname)) return

    try {
      const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
      if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return
      if (localStorage.getItem(OPT_OUT_KEY) === '1') return
    } catch {
      // storage can be blocked; tracking is still allowed in that case
    }

    lastPath.current = pathname
    // document.referrer describes how the visit *started*, so only the first page carries it.
    const entry = !sentFirst.current
    sentFirst.current = true

    const payload = JSON.stringify({
      path: pathname,
      entry,
      referrer: entry ? document.referrer : '',
      utm: entry ? new URLSearchParams(window.location.search).get('utm_source') || '' : '',
    })

    try {
      const queued = navigator.sendBeacon?.('/api/track', new Blob([payload], { type: 'application/json' }))
      if (!queued) {
        fetch('/api/track', { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {})
      }
    } catch {
      // never let analytics affect the page
    }
  }, [pathname])

  return null
}
