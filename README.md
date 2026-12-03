# Aureon

Aureon is receivables-management software for service businesses. It brings invoices and client payment history into one workspace, highlights overdue balances, and can prepare payment reminders for a person to review. Reminders remain human-approved; the application does not send them automatically from the recommendation queue.

## MVP workflows

- Create a workspace and add clients and invoices manually, or bring invoices in from QuickBooks or a CSV.
- Review outstanding, upcoming and overdue invoices; add payment promises and mark invoices paid.
- Run a Nova scan to prepare follow-up drafts, then review and approve them in the approvals queue.
- Manage workspace settings, team access and the QuickBooks connection.
- Explore the read-only sample workspace at `/demo` without a connected customer database.

**Current scope:** manual invoices and CSV import report USD. CSV files are limited to 1 MB and 5,000 invoice rows. Data is validated before import and saved in a single transaction. Multi-currency reporting is not yet supported; do not import other currencies.

## Requirements

- Node.js 20 or later and npm.
- A Supabase project with email authentication enabled and a PostgreSQL connection string.
- The `NOVA_AI_URL` and `NOVA_AI_SECRET` settings. The included Nova service prepares rule-based drafts, and the Next.js app has a TypeScript heuristic fallback when it is offline.

QuickBooks, Resend, Lemon Squeezy billing, Sentry, and a cron scheduler are optional integrations. Their variables are listed in `.env.example`.

## Run locally

1. Install dependencies and create your local environment file:

   ```bash
   npm ci
   cp .env.example .env.local
   ```

2. Fill the required values in `.env.local`:

   - `DATABASE_URL`: a Supabase Postgres connection string. Use the project’s pooler URL if direct connections are not available on your network.
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: find these in your Supabase project API settings. The normal app runtime does not use `SUPABASE_SERVICE_ROLE_KEY`; set it only when running the optional `scripts/seed-admin.ts` bootstrap script, and never expose it in client code or commit it.
   - `NOVA_AI_URL` and `NOVA_AI_SECRET`: use `http://localhost:8000` and a newly generated random secret. For the Python service, copy `nova-ai/.env.example` to `nova-ai/.env` and set the same secret as `NOVA_API_SECRET`. The root repository includes `npm run nova:setup` and `npm run nova:start`; see `nova-ai/README.md` for details.
   - `INTEGRATION_ENCRYPTION_KEY`: exactly 32 UTF-8 bytes for encrypting integration tokens. Generate a fresh value instead of reusing the placeholder, for example:

     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('base64url').slice(0,32))"
     ```

   Add `http://localhost:3000/**` to the allowed redirect URLs in Supabase Auth settings. For a deployed app, set `NEXT_PUBLIC_APP_URL` to its HTTPS origin and configure the production callback/allowed URL there as well.

3. Apply the checked-in database migrations to a **new or backed-up** database:

   ```bash
   npx drizzle-kit migrate
   ```

   Review the SQL and back up any existing production database before applying migrations. Do not run the repository’s historical one-off migration scripts against production as a substitute for the ordered migrations.

4. Start the app:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. If you run Nova locally, start it in a second terminal and point `NOVA_AI_URL` at it.

## Integrations and scheduled work

- **QuickBooks:** configure the optional `QUICKBOOKS_*` values in `.env.local`; register `http://localhost:3000/api/integrations/quickbooks/callback` as the OAuth redirect URI in Intuit’s sandbox app. Set `QUICKBOOKS_ENVIRONMENT=sandbox` locally. For production, use Intuit’s production app and callback URL.
- **Email:** configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to enable transactional email delivery. Approval remains the human checkpoint.
- **Scheduled scan:** configure a random `CRON_SECRET` and have your host call `POST /api/cron/scan` with `Authorization: Bearer <CRON_SECRET>` on your desired cadence. Keep this secret server-side. The dashboard also provides a manual scan path.
- **Billing/monitoring:** Lemon Squeezy and Sentry are optional; configure only the relevant variables from `.env.example` when you connect those services.

## Validation commands

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

`npm run test:integration` exercises database-backed workflows and requires the integration-test environment described in the repository’s Vitest config. Use real service credentials only in an untracked local env file or the deployment secret manager.

## Project structure

- `src/app`: public pages, authenticated dashboard, demo, API routes and server actions.
- `src/components`: UI primitives, navigation, landing-page tools and interactive feature components.
- `src/db`: Drizzle schema and database connection.
- `src/lib`: financial calculations, plans, Nova integration, imports, QuickBooks sync, and approval utilities.
- `supabase/migrations`: ordered database migrations.
- `nova-ai`: companion Nova service.

## Security notes

Do not commit `.env.local`, service-role keys, OAuth secrets, encryption keys, webhook tokens, or customer exports. Server actions must authenticate the caller, verify organization ownership and validate every submitted value. Before a public production launch, complete a deployment-specific security and privacy review, configure production redirect URLs and HTTPS, and verify database backups, email deliverability, monitoring, and cron execution.
