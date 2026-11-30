# QuickBooks sandbox staging runbook

This runbook is for a separate staging deployment. **Do not change the production Render service or its QuickBooks environment.** The production service has a global QuickBooks environment selector and uses one `DATABASE_URL` for every tenant. A sandbox OAuth connection on that deployment could send production workspaces to the sandbox API and store sandbox company data in the production database.

## Staging environment requirements

Provision or select a staging-only Render web service, staging PostgreSQL database, and staging Supabase project. Do not reuse production `DATABASE_URL`, Supabase URL/keys, or the Neon off-site backup database. Use a new staging-only `INTEGRATION_ENCRYPTION_KEY` of exactly 32 bytes. Configure the service with the Intuit **Development** app's client ID and secret, `QUICKBOOKS_ENVIRONMENT=sandbox`, the exact staging origin as `NEXT_PUBLIC_APP_URL`, and `QUICKBOOKS_REDIRECT_URI=https://<staging-host>/api/integrations/quickbooks/callback`.

Store secrets directly in the staging service's secret settings. Do not put secret values in source control, pull requests, issue trackers, or chat. Keep scheduled scans and backups disabled for the staging exercise unless they are separately reviewed and explicitly enabled.

When the staging hostname is known, add only that exact staging callback URI to the Intuit Development app. Do not replace or remove the existing redirect URI and do not edit Production app settings. The Intuit consent screen must identify Aureon's Development app; select only an Intuit sandbox company. If a real company is offered or the app identity is unclear, stop before approving consent.

## Validation boundaries

Use staging only for OAuth, sandbox customer/invoice import, manual sync, disconnect/reconnect, and error recovery. Confirm the connected company is the intended sandbox company and verify imported rows exist only in the staging database and organization. Pagination tests should cross the 1,000-record page boundary; the provider requests 1,000 rows at a time until it receives a shorter page.

Do not treat normal Aureon invoice creation as QuickBooks write-through: `createInvoiceAction` still writes only to Aureon's database. Do not run an invoice-write test until customer and item mapping, external-ID persistence, idempotent retry handling, and failure recovery are implemented and reviewed. This runbook does not authorize creating invoices or sending email.

## Code behavior in this branch

The QuickBooks OAuth callback returns to `/dashboard/settings`, which is the actual settings route. Settings copy no longer describes the requested accounting permission as read-only. The provider supports paged customer, invoice, and payment queries. `QUICKBOOKS_ENVIRONMENT` defaults to `sandbox` only when unset and otherwise accepts only `sandbox` or `production`; invalid values fail closed instead of silently choosing the production API host. Recurring invoice creates use the local invoice UUID as QuickBooks `requestid` and persist the returned QuickBooks invoice ID before fetching the hosted link, so a retry can reuse the known external ID rather than intentionally creating another invoice.

## Resource and release gates

A staging service and its database/Auth resources are not provisioned by this code change. Before provisioning, review whether the selected Render/Supabase plans have capacity and whether any charges or usage limits apply. Do not push this branch to production `main`: the production Render service auto-deploys from that branch. Deploy this branch only to a separately configured staging service after the required resources and secrets are available. Keep production variables and deployment untouched.
