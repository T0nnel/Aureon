# Intuit app assessment: answers for Aureon

Questions are Intuit's questionnaire as captured in October 2026. Wording may differ slightly: pick the answer that matches the
intent. **YOUR CALL** = depends on you, answer truthfully. **DO FIRST** = do this before you answer Yes.

## 0. Do these BEFORE you open the questionnaire
1. **Sandbox test (DO FIRST, Intuit asks about it).** Create a QuickBooks *Development* app, use the sandbox company Intuit gives you, and on a
   private test deployment set `QUICKBOOKS_ENVIRONMENT=sandbox`, `QUICKBOOKS_ENABLE_SANDBOX=true`, `QUICKBOOKS_CLIENT_ID/SECRET` (development keys),
   `QUICKBOOKS_REDIRECT_URI=https://YOUR-SITE/api/integrations/quickbooks/callback`. Make your own org Pro (Supabase > `organizations` > `plan = pro`).
   Then: Connect > Sync Now (customers and invoices appear) > Disconnect > Connect again. Do it twice.
2. In the Intuit developer dashboard > app > **Settings / URLs**, fill in exactly:

| Field | Value |
|---|---|
| Host domain | `YOUR-SITE` (e.g. `aureon-xfke.onrender.com`) |
| Launch URL | `https://YOUR-SITE/dashboard/settings/integrations` |
| Redirect URI | `https://YOUR-SITE/api/integrations/quickbooks/callback` (must equal `QUICKBOOKS_REDIRECT_URI`) |
| Disconnect URL | `https://YOUR-SITE/quickbooks/disconnected` |
| End-user license agreement URL | `https://YOUR-SITE/eula` |
| Privacy policy URL | `https://YOUR-SITE/privacy` |
| Webhooks endpoint (optional) | `https://YOUR-SITE/api/webhooks/quickbooks` + copy the verifier token into `QUICKBOOKS_WEBHOOK_VERIFIER_TOKEN` |
| Scopes | `com.intuit.quickbooks.accounting` only |

3. Deploy this code and confirm `/eula`, `/privacy`, `/quickbooks/disconnected` open without logging in.

## General Questions
| # | Question | Answer |
|---|---|---|
| 1 | Complaints, lawsuits or regulator requests? | **YOUR CALL** (typically No) |
| 2 | Worked with legal counsel on regulations / user data? | **YOUR CALL** |
| 3 | Reviewed and will comply with the security policies? | **Yes**, after reading Intuit's security requirements (summary of what the app does: HTTPS only, tokens AES-256-GCM encrypted, secrets only in environment variables, per-organization access control). |
| 4 | App relevant to QuickBooks / accounting / finance workflows? | **Yes** (invoice follow-up, cash-flow, recurring invoicing for QuickBooks users). |
| 5 | On sanctions lists / embargoed jurisdictions? | **YOUR CALL** (typically No) |
| 6 | Any generative AI functionality? | **Yes.** AI drafts invoice follow-up emails and insights. If asked whether QuickBooks data is used to **train** models: **No**. First emails need human approval. The privacy policy now says this. |

## App Information
| # | Question | Answer |
|---|---|---|
| 1 | Which is true about your app? | Tick **built from scratch and wrote the code that interacts with Intuit APIs and data**. |
| 2 | Platform | **Web / SaaS** |
| 3 | How does it interact with Intuit data? | **Reads** (customers, invoices, company info) **and writes** (creates invoices for Recurring Invoice Automation). It can also **delete** unsent invoices it created when a customer removes a schedule; tick that if offered. |
| 4 | Private or public? | **Public** (you sell it to other businesses). A QuickBooks App Store listing is optional. |
| 5 | Who can use it? | QuickBooks company **admin who connects** the app. (Only a QBO admin can authorize, and Aureon only allows workspace owners/admins to start the connection.) |
| 6 | Integrates with other platforms? | No other *accounting* platform. If you must list platforms: Supabase (database/auth), Paystack (billing only, receives no QuickBooks data), email and AI providers. |

## Payments / Money Movement and Payments API
Aureon does **not** use the QuickBooks Payments API and does not move money through Intuit. Customers who pay an invoice use Intuit's own hosted
invoice link; Aureon never handles those funds or card data. If a Payments section still appears, answer **No / not applicable**. Your own subscription
billing (Paystack) is separate and shares no QuickBooks data.

## Authorization and Authentication
| # | Question | Answer |
|---|---|---|
| 1 | Tested connect, disconnect, reconnect with a sandbox company? | **Yes, but ONLY after you did step 0.1.** |
| 2 | How often do you refresh access tokens? | Automatically, shortly before each token expires (about hourly while the app is in use) and immediately on an HTTP 401. |
| 3 | Retry failed authorization requests? | **Yes.** Temporary failures (network, 5xx, throttling) keep the connection and retry on the next scheduler run; a 401 triggers one refresh-and-retry. Permanently revoked grants are not retried. |
| 4 | Ask customers to reconnect on an auth error? | **Yes.** Settings > Integrations shows "authorization expired or was revoked" with a **Reconnect QuickBooks** button. |
| 5 | Used the Intuit discovery document? | **Yes.** Endpoints come from Intuit's discovery document (validated, with a safe fallback). |
| 6a | Handle expired access tokens? | **Yes** (proactive refresh + refresh on 401). |
| 6b | Handle expired refresh tokens? | **Yes** (marked expired, customer prompted to reconnect). |
| 6c | Handle `invalid_grant`? | **Yes.** |
| 6d | Handle CSRF errors? | **Yes** (random state nonce checked against a secure HttpOnly cookie; session must match the workspace). |
| 7 | Rely on the OAuth Playground / offline tools for tokens? | **No.** |

## API Usage
| # | Question | Answer |
|---|---|---|
| 1 | API categories | **Accounting API** only |
| 2 | How often per customer? | Webhook-driven real time updates when enabled, plus at most one scheduled sync per customer every 30 minutes, plus manual "Sync Now". Pick "Hourly / multiple times per day" or the closest option. |

## Accounting API
| # | Question | Answer |
|---|---|---|
| 1 | QuickBooks Online versions | Tick the versions you tested in the sandbox (the sandbox is a Plus-class company). Only core Customer/Invoice/CompanyInfo features are used, so Simple Start / Essentials / Plus / Advanced all work. |
| 2 | Handle users gaining/losing version-specific features? | **Yes.** Only core, non-version-specific entities are used; any API failure is recorded and shown to the customer. |
| 3 | Features used | Tick only what you verified. Do **not** tick sales tax, classes, projects, etc. unless you tested them. |
| 4 | Webhooks active and functional? | **Yes** only if you configured the endpoint and verifier token (step 0.2) and saw it work; otherwise **No** (scheduled sync still works). The endpoint validates Intuit's signature and replies 200 immediately. |
| 5 | Use CDC? | **No.** |

## Error Handling
| # | Question | Answer |
|---|---|---|
| 1 | Tested API errors incl. syntax and validation errors? | **Yes.** Automated tests cover 400 validation faults, 401, 429 and 5xx; also trigger one in the sandbox (e.g. a duplicate invoice number). |
| 2 | Capture `intuit_tid` from response headers? | **Yes.** Captured on every call and logged with errors; shown in the error text stored for the customer. |
| 3 | Store all error info in logs for troubleshooting? | **Yes.** Structured JSON logs (fault code, type, HTTP status, intuit_tid, no customer financial data) in Render logs, plus the last sync error per integration. |
| 4 | Way to contact you for support inside the app? | **Yes.** "Contact support" links on the Integrations card (mailto: aureonservices@outlook.com). |

## Security
| # | Question | Answer |
|---|---|---|
| 1 | Security breach needing notification? | **YOUR CALL** (typically No) |
| 2 | Security team assessing vulnerabilities regularly? | **YOUR CALL**, answer honestly for your situation. |
| 3 | Client ID/secret stored securely (not hardcoded or in browser logs)? | **Yes.** Only in Render environment variables; the repository contains no secrets. |
| 4 | Multi-factor authentication? | **No** (not enforced in Aureon today; do not claim otherwise). Enabling Supabase TOTP MFA later lets you answer Yes. |
| 5 | Captcha for authentication? | **No** |
| 6 | WebSocket? | **No** |
| 7 | Intuit data used by or shown to anyone other than that customer? | **No.** Data is only visible inside the customer's own workspace; it is not sold or used for training. |

## After approval
Set on Render: `QUICKBOOKS_ENVIRONMENT=production`, production `QUICKBOOKS_CLIENT_ID` / `QUICKBOOKS_CLIENT_SECRET`, `QUICKBOOKS_REDIRECT_URI`,
`QUICKBOOKS_WEBHOOK_VERIFIER_TOKEN`; remove `QUICKBOOKS_ENABLE_SANDBOX`; redeploy. The site then drops "coming soon" automatically.
