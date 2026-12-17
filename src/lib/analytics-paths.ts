/**
 * Client-safe constants for visitor analytics (no Node imports, so the browser bundle can use it).
 */

/**
 * Only these public routes are recorded. An allow-list keeps the table small and stops anyone
 * from filling it with arbitrary paths. Dashboard, auth and API routes are never tracked.
 */
export const TRACKED_PATHS = [
  '/',
  '/pricing',
  '/login',
  '/invite',
  '/privacy',
  '/terms',
  '/eula',
  '/security',
  '/ai-for-agencies',
  '/ai-invoice-follow-up',
] as const

export function normalizePath(path: string): string {
  const clean = path.split(/[?#]/)[0] || '/'
  return clean.length > 1 ? clean.replace(/\/+$/, '') : clean
}

export function isTrackedPath(path: string): boolean {
  return (TRACKED_PATHS as readonly string[]).includes(normalizePath(path))
}

/** localStorage flag that lets the site owner exclude their own browser from the stats. */
export const OPT_OUT_KEY = 'aureon-no-track'
