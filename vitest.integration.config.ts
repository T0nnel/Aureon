import { defineConfig } from 'vitest/config'
import path from 'path'

/**
 * Integration test project — runs against a real, embedded Postgres.
 * Separate from the unit config so the fast suite stays fast:
 *   npm test                → unit only (no DB)
 *   npm run test:integration → boots embedded Postgres, applies migrations
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['tests/integration/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Integration files run sequentially to share one Postgres instance.
    fileParallelism: false,
    env: {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:55432/aureon_test',
      // Satisfies fail-fast validation in src/env.ts when app modules import @/db.
      SUPABASE_SERVICE_ROLE_KEY: 'integration-dummy',
      NOVA_AI_SECRET: 'integration-dummy',
      NOVA_AI_URL: 'http://localhost:9999',
      INTEGRATION_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef',
      NEXT_PUBLIC_SUPABASE_URL: 'https://integration-dummy.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'integration-dummy',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
})
