/**
 * Product Analytics Utility
 * 
 * Logs events structurally to the console. In a real production setup, 
 * this would send events to PostHog, Mixpanel, or Segment.
 */

type AnalyticsEvent = 
  | 'SIGNED_UP'
  | 'ORGANIZATION_CREATED'
  | 'ONBOARDING_STARTED'
  | 'ONBOARDING_COMPLETED'
  | 'FIRST_CLIENT_CREATED'
  | 'FIRST_INVOICE_CREATED'
  | 'CSV_IMPORTED'
  | 'QUICKBOOKS_CONNECTED'
  | 'QUICKBOOKS_SYNC_COMPLETED'
  | 'FIRST_NOVA_SCAN'
  | 'FIRST_RECOMMENDATION_GENERATED'
  | 'FIRST_APPROVAL_CREATED'
  | 'FIRST_ACTION_APPROVED'
  | 'AHA_MOMENT_REACHED'

interface AnalyticsPayload {
  organizationId?: string
  userId?: string
  [key: string]: any
}

export function trackEvent(eventName: AnalyticsEvent, payload?: AnalyticsPayload) {
  // In production, this would be `posthog.capture(eventName, payload)`
  console.info(JSON.stringify({
    type: 'ANALYTICS_EVENT',
    event: eventName,
    timestamp: new Date().toISOString(),
    ...payload
  }))
}
