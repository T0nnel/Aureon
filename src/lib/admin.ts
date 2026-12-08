/**
 * Super-admin check for developer/admin-only controls (e.g. God Mode plan switcher).
 * Defaults to the seeded admin account (`admin@aureon.dev`) and can be extended
 * via the comma-separated `ADMIN_EMAILS` environment variable.
 */
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  const normalized = email.trim().toLowerCase()
  const configured = (process.env.ADMIN_EMAILS || 'admin@aureon.dev')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  return configured.includes(normalized)
}
