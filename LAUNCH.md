# Aureon launch checklist

Work top to bottom. Items marked **BLOCKER** will stop you taking money or signing users up.

## 1. Database (Supabase)
- [ ] **BLOCKER** Run migrations on the production DB: `DATABASE_URL=<prod> npx drizzle-kit migrate` (includes `0003_enable_rls.sql`).
- [ ] Auth → URL Configuration: Site URL = your live URL; add `https://<your-domain>/**` to Redirect URLs.
- [ ] **BLOCKER** Auth emails: Supabase's built-in email sender has a very low hourly limit. Either configure custom SMTP (e.g. Resend) in Auth settings, or temporarily turn off "Confirm email" so signups don't stall.
- [ ] Turn on database backups.

## 2. Hosting (Render, per `.github/workflows/aureon-scan.yml`)
- [ ] Build: `npm ci && npm run build` · Start: `npm start` · Node 20+.
- [ ] Use a paid instance. Free instances sleep after idle and the first visitor waits ~30–60s.
- [ ] Set every variable from `.env.example`. `NEXT_PUBLIC_*` values are baked in at **build** time, so redeploy after changing them.
- [ ] `NEXT_PUBLIC_APP_URL` = your live HTTPS URL (now drives sitemap, robots, social previews).
- [ ] `NEXT_PUBLIC_DEMO_MODE=false`.
- [ ] Generate fresh secrets: `INTEGRATION_ENCRYPTION_KEY` (exactly 32 chars), `CRON_SECRET`, `NOVA_AI_SECRET`.
- [ ] Check `https://<your-domain>/api/health` responds.

## 3. Payments (Lemon Squeezy)
- [ ] **BLOCKER** Store is activated for live mode (Lemon Squeezy may need to approve your store before live payments work; check now).
- [ ] Create the Pro subscription product; copy its checkout link into `NEXT_PUBLIC_PRO_CHECKOUT_URL`.
- [ ] Set `LEMON_SQUEEZY_VARIANT_PRO` to the variant ID (exact match beats name guessing).
- [ ] Webhook → `https://<your-domain>/api/webhooks/lemonsqueezy`, events: `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_expired`. Put the signing secret in `LEMONSQUEEZY_WEBHOOK_SECRET`.
- [ ] **Test end to end in test mode first**: sign up → trial banner → Upgrade → pay → confirm the org's plan flips to `pro` in the DB.
- [ ] Then switch to live keys and do one real purchase and refund.

## 4. Email
- [ ] **BLOCKER for follow-ups** Verify a sending domain in Resend and set `RESEND_FROM_EMAIL` to an address on it. Without this the code falls back to `@aureon.ai` addresses, which only work if you own and have verified that domain.
- [ ] `RESEND_API_KEY` set.

## 5. Scheduled scan
- [ ] Render env: `CRON_SECRET`. GitHub repo → Settings → Secrets: `AUREON_CRON_SECRET` (same value). Variables: `AUREON_SCAN_ENABLED=true`.
- [ ] If your URL is not `aureon-xfke.onrender.com`, edit `AUREON_APP_URL` in `.github/workflows/aureon-scan.yml`.
- [ ] Trigger "Run workflow" manually once and confirm it returns 200.

## 6. Decisions only you can make
- **QuickBooks is advertised as a Pro feature.** Intuit typically requires app review before production keys are issued. If you are still on sandbox keys (`QUICKBOOKS_ENVIRONMENT=sandbox`), real customers cannot connect their books. Either confirm production access, or label it "coming soon" on `/pricing` before selling Pro.
- Legal pages use `aureonservices@outlook.com`. Fine for launch; a domain email looks more credible.
- The trial/billing "Upgrade" path only works once `NEXT_PUBLIC_PRO_CHECKOUT_URL` is set. If it is missing, `/checkout` silently returns the user to the dashboard.

## 7. Final smoke test (use a fresh incognito window)
- [ ] Landing page loads, `/pricing`, `/demo`, `/privacy`, `/terms`, `/security` all load.
- [ ] Sign up → onboarding → add a client and invoice → import a CSV.
- [ ] Run a Nova scan → approve a follow-up → email arrives.
- [ ] Upgrade flow completes and the plan changes.
- [ ] `/sitemap.xml` and `/robots.txt` show your real domain.
