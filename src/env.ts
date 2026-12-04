/**
 * Environment variables validation
 * This file ensures the app fails early if critical environment variables are missing.
 */

const requiredServerVars = [
  'DATABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'INTEGRATION_ENCRYPTION_KEY',
]

const requiredClientVars = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
]

export function validateEnv() {
  if (typeof window !== 'undefined') return // Only validate on server

  const missingServer = requiredServerVars.filter((key) => !process.env[key])
  const missingClient = requiredClientVars.filter((key) => !process.env[key])

  const missing = [...missingServer, ...missingClient]

  if (missing.length > 0) {
    throw new Error(
      `❌ Invalid environment configuration. Missing required environment variables: ${missing.join(
        ', '
      )}`
    )
  }

  // Validate Encryption Key length
  const encKey = process.env.INTEGRATION_ENCRYPTION_KEY
  if (encKey && encKey.length < 16) {
    throw new Error(
      '❌ Invalid INTEGRATION_ENCRYPTION_KEY. Use a random secret of at least 16 characters (32+ recommended).'
    )
  }
}
