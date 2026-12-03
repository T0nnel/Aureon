# Aureon launch checklist

Items marked **BLOCKER** stop you taking money or signing users up. Code is already handled
where it can be; what remains below is configuration only you can do (accounts, keys, DNS).

## 0. Payment provider decision (already made for tonight)
Keep **Lemon Squeezy**. It is already integrated and tested in this repo, it is a merchant of record
(handles VAT/sales tax for you), and it pays out to Kenyan bank accounts and PayPal.
- Payoneer is **not** a fit: it has no subscription billing, and its recurring payments are US-only.
- **Paystack (Kenya)** is the right phase-2 add-on for Kenyan customers: cards support auto-recurring, M-Pesa works for
  one-off payments but **cannot auto-renew**, so M-Pesa customers must re-pay each period. Needs new code + KYC.

## 1. Database (Supabase)
- [ ] **BLOCKER** Run migrations on the production DB: `DATABASE_URL=<prod> npx drizzle-kit migrate`.
- [ ] Auth → URL Configuration: Site URL = your live URL; add `https://<your-domain>/**` to Redirect URLs.
- [ ] **BLOCKER** Auth → SMTP Settings: enable custom SMTP (Resend SMTP works: host `smtp.resend.com`, user `resend`,
      password = your Resend API key, sender on your verified domain). Otherwise signup emails hit Supabase's tiny
      built-in limit. Stopgap for tonight: Auth → Providers → Email → turn off "Confirm email".
- [ ] Enable backups.

## 2. Hosting (Render)
- [ ] New → Blueprint → select this repo (uses `render.yaml`, paid `starter` instance so it never sleeps).
- [ ] Fill every prompted env var. `INTEGRATION_ENCRYPTION_KEY` must be exactly 32 chars (command is in render.yaml).
- [ ] `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_PRO_CHECKOUT_URL` are baked in at **build** time: set them first, or redeploy after.
- [ ] Open `https://<your-domain>/api/health` and see `"database":"ok"`.

## 3. Payments (Lemon Squeezy)
- [ ] **BLOCKER** Settings → Payouts: add your Kenyan bank or PayPal. Then Activate store (it may be reviewed first).
- [ ] Create the Pro subscription ($49/mo). Copy its checkout link → `NEXT_PUBLIC_PRO_CHECKOUT_URL`.
- [ ] Copy the variant ID → `LEMON_SQUEEZY_VARIANT_PRO`.
- [ ] Settings → Webhooks → URL `https://<your-domain>/api/webhooks/lemonsqueezy`, events: `subscription_created`,
      `subscription_updated`, `subscription_cancelled`, `subscription_expired`; paste the signing secret into `LEMONSQUEEZY_WEBHOOK_SECRET`.
- [ ] **Test in Lemon Squeezy test mode first** (toggle at top of dashboard, use test card 4242 4242 4242 4242):
      sign up → /pricing → Start with Pro → pay → in Supabase table `organizations` confirm `plan = pro`,
      `subscription_status = active`. Then switch to live and make one real purchase.
- [ ] If the store isn't approved yet: leave `NEXT_PUBLIC_PRO_CHECKOUT_URL` empty. /pricing automatically shows
      "Request Pro access (email us)" instead of a broken button, so you can still take orders manually.

## 4. Email (Resend)
- [ ] **BLOCKER for follow-ups and invites** Verify your sending domain in Resend (add the DNS records it shows).
- [ ] `RESEND_API_KEY` and `RESEND_FROM_EMAIL="Aureon <billing@yourdomain.com>"`.
      Without `RESEND_FROM_EMAIL` the app now refuses to send and says why (no silent failures).

## 5. QuickBooks
Handled in code: unless `QUICKBOOKS_ENVIRONMENT=production` **and** client ID/secret are set, the site shows
"QuickBooks Integration (coming soon)", the landing page stops promising it, and the Connect button is replaced by a
"use CSV import" note. To turn it on later: get production keys approved by Intuit, set the three env vars, redeploy.

## 6. Scheduled scan
- [ ] Render env `CRON_SECRET`; GitHub repo → Settings → Secrets → `AUREON_CRON_SECRET` (same value);
      Variables → `AUREON_SCAN_ENABLED=true`.
- [ ] If your URL isn't `aureon-xfke.onrender.com`, edit `AUREON_APP_URL` in `.github/workflows/aureon-scan.yml`.
- [ ] Actions → "Aureon five-minute scan" → Run workflow once; confirm green.

## 7. Final smoke test (incognito)
- [ ] `/`, `/pricing`, `/demo`, `/privacy`, `/terms`, `/security` load.
- [ ] Sign up → onboarding → add client + invoice → CSV import.
- [ ] Nova scan → approve follow-up → email arrives.
- [ ] Upgrade flow changes the plan. `/sitemap.xml` and `/robots.txt` show your real domain.
