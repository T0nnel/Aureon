# Aureon launch guide (do these in order, ~45 minutes)

Code is finished: Paystack billing, Gmail SMTP email, honest QuickBooks gating, secure webhooks. What remains is
accounts and keys that only you can enter. **Never paste secrets into code or chat; paste them only into the
dashboards named below.**

---
## 0. Rotate the Gmail app password (2 min) — do this first
The old one was pasted into a chat, so treat it as leaked.
1. https://myaccount.google.com/apppasswords (2-Step Verification must be on).
2. Delete the old "Aureon" app password. Create a new one. Copy the 16 letters.
You will paste the new one in two places below: **Supabase** (step 2) and **Render** (step 4).

## Public legal pages (for Intuit / Paystack / app-store forms)
Once deployed, these are public (no login). Replace the domain with yours:
- End-user license agreement URL: `https://aureon-xfke.onrender.com/eula`
- Privacy policy URL: `https://aureon-xfke.onrender.com/privacy`
- Terms of service URL: `https://aureon-xfke.onrender.com/terms`
They only work after you push and Render finishes deploying. Review them once; the refund wording (fees non-refundable,
cancel any time, keep access to period end) and Kenyan governing law are my defaults. Edit `src/app/eula/page.tsx` if you want different terms.

## 1. Paystack account (10 min + up to 24h for live activation)
1. Sign up at https://paystack.com/ke (free). Verify email.
2. Dashboard top-left: you start in **Test mode**. Settings > API Keys & Webhooks > copy the **Test Secret Key** (`sk_test_...`).
3. Settings > API Keys & Webhooks > **Test Webhook URL**: `https://YOUR-SITE/api/webhooks/paystack`  (same URL later for Live).
4. Click **Activate your business** now (Starter/individual: National ID or passport + personal bank account or M-Pesa number).
   Tick **international payments** so you can charge USD cards. Activation typically takes up to 24h, so start it first.
5. Paying out in USD needs a USD bank account; otherwise Paystack converts to KES. If USD charging is not enabled for you,
   set `PAYSTACK_CURRENCY=KES` and `PAYSTACK_PRO_PRICE=6300` in Render; the pricing page updates itself.

## 2. Supabase (10 min)
1. **Migrations** (one time, from any computer with Node): in the repo run
   `DATABASE_URL="<your Supabase connection string>" npx drizzle-kit migrate`
2. Authentication > **SMTP Settings** > enable custom SMTP:
   host `smtp.gmail.com`, port `465`, username `YOUR_GMAIL_ADDRESS`, password = **new app password**,
   sender email `YOUR_GMAIL_ADDRESS`, sender name `Aureon`.
3. Authentication > URL Configuration: Site URL = `https://YOUR-SITE`; add `https://YOUR-SITE/**` to Redirect URLs.
4. Gmail allows roughly 500 emails/day. Fine for launch; move to a domain-based sender (Resend) when you grow.

## 3. Put the code live
In your local clone: `git am 000*.patch` then `git push`. Render rebuilds automatically if auto-deploy is on.

## 4. Render (15 min) — use your existing service `aureon-xfke`
1. Dashboard > your service > **Settings > Instance Type > Starter ($7/mo)**. Required: free instances sleep and block SMTP.
2. **Environment** tab > add (Add Environment Variable). Keys with * are secrets:

| Key | Value |
|---|---|
| NEXT_PUBLIC_APP_URL | `https://aureon-xfke.onrender.com` (or your custom domain) |
| NEXT_PUBLIC_DEMO_MODE | `false` |
| DATABASE_URL* , NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY* | from Supabase (Project Settings > API / Database) |
| INTEGRATION_ENCRYPTION_KEY* | any long random text (30+ characters). It no longer has to be exactly 32 |
| CRON_SECRET* , NOVA_AI_SECRET* | any long random text each |
| PAYSTACK_SECRET_KEY* | `sk_test_...` first, `sk_live_...` after activation |
| PAYSTACK_CURRENCY / PAYSTACK_PRO_PRICE | `USD` / `49` (or `KES` / `6300`) |
| SMTP_USER | `YOUR_GMAIL_ADDRESS` |
| SMTP_PASS* | the **new** Google app password |

   Don't know where to get random text? Use any password manager's "generate" button (30+ characters).
3. **Manual Deploy > Deploy latest commit**. Wait for "Live". `NEXT_PUBLIC_*` values are baked in at build time, so
   always redeploy after changing them.
4. Open `https://YOUR-SITE/api/health`: you want `"database":"ok"`.

## 5. Test the money flow in Paystack TEST mode (10 min)
1. Incognito window > sign up (check the confirmation email arrives) > onboarding.
2. /pricing > **Start with Pro** > Paystack page > test card `4084 0840 8408 4081`, any future expiry, CVV `408`, PIN `0000`, OTP `123456`.
3. You should land on the dashboard on Pro. In Supabase > Table editor > `organizations`: `plan = pro`, `subscription_status = active`.
4. Paystack dashboard > Transactions shows the payment; Settings > Webhooks > logs show 200 responses.

## 6. Go live
1. When Paystack approves activation: swap `PAYSTACK_SECRET_KEY` to `sk_live_...` in Render, set the **Live Webhook URL** to the same
   `https://YOUR-SITE/api/webhooks/paystack`, redeploy.
2. Make one real purchase with your own card, then refund it from the Paystack dashboard.
3. Until activation is approved you can still sell: every customer can pay, and if checkout errors, the site shows
   an "email us" notice so no lead is lost.

## 7. Scheduled follow-up scan (5 min)
GitHub repo > Settings > Secrets and variables > Actions: secret `AUREON_CRON_SECRET` = the same value as Render's `CRON_SECRET`;
variable `AUREON_SCAN_ENABLED` = `true`. If your URL isn't `aureon-xfke.onrender.com`, edit `AUREON_APP_URL` in
`.github/workflows/aureon-scan.yml`. Then Actions > run once and confirm green.

## What changed in the code (for reference)
- **Paystack** subscriptions: hosted checkout, instant activation on return (server-verified), signed webhooks for renewals,
  failed payments and cancellations. Lemon Squeezy still works as a fallback if you ever set its link.
- **Email** sends through your Gmail SMTP (no domain needed). Resend remains an alternative.
- **QuickBooks** shows "coming soon" until Intuit production keys are set (`QUICKBOOKS_ENVIRONMENT=production`).
- Encryption key can be any strong secret; sitemap/robots/social previews follow `NEXT_PUBLIC_APP_URL`.
- M-Pesa: Paystack supports it for one-off payments but it cannot auto-renew, so Pro (a subscription) is card-based for now.

## Known limits (be upfront with customers)
- Cancellation today = email you; Paystack stops renewals when you disable the subscription in its dashboard.
- Lint (53 pre-existing `any` errors) fails in CI but does not affect the running app.
