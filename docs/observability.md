# Observability Setup

Aureon's observability has three layers. Each catches a different failure
mode — you want all three enabled in production:

| Layer | Catches | Requires |
|---|---|---|
| **Structured logs** | Anything reachable from a request/cron log line | Nothing — always on |
| **Sentry** | Errors + warnings, aggregated, with alerts | `SENTRY_DSN` |
| **Dead-man switch** | The cron *silently stopping* (no invocation at all) | `CRON_HEARTBEAT_URL` |

The key insight: **error tracking cannot detect a cron that never runs.** If
the Vercel schedule is misconfigured, the deploy broke the route, or the
account is suspended, no error is ever thrown — there is just silence. Only an
external monitor that expects a ping and doesn't get one can raise that alarm.

---

## 1. Structured logs (always on)

Every server event emits one JSON line to stdout with `ts`, `level`, `event`,
and — where relevant — `orgId`, `requestId`, and `meta`. Secrets are scrubbed
automatically; an `err` argument is serialized with name/message/stack.

```json
{"ts":"2026-09-13T19:02:50.784Z","level":"error","event":"cron.qb_sync_failed","orgId":"...","error":{"name":"Error","message":"..."}}
```

Filter per tenant in any log drain with `orgId`. Level is controlled by
`LOG_LEVEL` (`debug` default in dev, `info` in production).

---

## 2. Sentry — live with one env var

`src/lib/sentry.ts` initializes on first use and the logger fans every
`warn`/`error` to it automatically. To go live:

```bash
# Vercel (or your host) → Environment Variables
SENTRY_DSN=https://yourkey@o123.ingest.sentry.io/456
```

That's it. No code changes. Recommended extras (all optional):

| Variable | Purpose |
|---|---|
| `SENTRY_ENVIRONMENT` | Defaults to `NODE_ENV`; set `staging`/`production` to distinguish |
| `SENTRY_RELEASE` | Release tag (Vercel injects its own if unset) |
| `SENTRY_TRACES_SAMPLE_RATE` | Overrides the default (0.1 in production, 0 in dev) |

Events arrive tagged with `aureon_event` (the log event name) and `orgId`
where present, so you can alert on e.g.
`aureon_event:cron.qb_sync_failed` or `aureon_event:billing.sweep_org_failed`.

Migrating to the full `@sentry/nextjs` wizard setup later
(`npx @sentry/wizard@latest -i nextjs`) is non-breaking — `captureError`
guards on initialization and keeps working either way.

**Suggested alert rules** (Sentry → Alerts):
- Any `webhook.lemonsqueezy_error` → email immediately (billing events)
- `cron.scan_failed` ≥ 1 in 15 min → email
- `recurring.qb_push_failed` ≥ 5 in 1 hour → email (systemic sync problem)

---

## 3. Cron dead-man switch

`src/app/api/cron/scan` pings an external heartbeat monitor after every run:
the base URL on success, `/fail` on a handled error. If the pings stop, the
monitor alerts you — that is the whole mechanism.

### Setup (heartbeat.services, free tier)

1. Create a check named "Aureon cron" with period **5 minutes** and grace
   **5 minutes** (the cron fires every 5 min per `vercel.json`).
2. Copy the ping URL, e.g. `https://hc-ping.com/<uuid>`.
3. Set it in your host's env vars:

```bash
CRON_HEARTBEAT_URL=https://hc-ping.com/<uuid>
```

### What trips the alarm

| Scenario | Detection |
|---|---|
| Cron silently stops (deploy/schedule/account) | Monitor timeout — **only the heartbeat catches this** |
| Run throws before the success ping | `/fail` endpoint ping → immediate alert |
| `CRON_SECRET` misconfigured (auth always rejects) | No ping — monitor timeout (auth failures never ping) |
| Individual org scan failures | *Not* an alert — handled per-org, visible as `cron.scan_complete` with `errors: N` |
| Monitor unreachable from the app | Monitor's own timeout fires — correct signal anyway |

Design guarantee: the ping is fire-and-forget with a 3s timeout — a monitor
outage can never fail the cron run itself.

---

## Verifying the whole chain (5 minutes)

1. **Logs:** `vercel logs --follow` (or drain) → trigger a manual scan → see
   `cron.scan_started` / `cron.scan_complete` JSON lines.
2. **Sentry:** with `SENTRY_DSN` set, temporarily log an error
   (`log.error('smoke.test', {}, new Error('sentry-smoke'))`) → confirm the
   issue appears in the Sentry dashboard within ~30s.
3. **Heartbeat:** with `CRON_HEARTBEAT_URL` set → trigger a scan → the
   monitor dashboard shows a green check. Then pause the cron for >10 min and
   confirm the alert email arrives. Re-enable.
