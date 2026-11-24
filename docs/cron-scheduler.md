# Aureon five-minute scan scheduler

A scheduled GitHub Actions workflow is prepared in `.github/workflows/aureon-scan.yml`. It runs at a five-minute cadence only after the repository variable `AUREON_SCAN_ENABLED` is explicitly set to the lowercase value `true`. Until then, the scheduled workflow allocates no runner and does not call Aureon.

## Before enabling

Do not enable production scans until the QuickBooks sandbox has been connected and the import, invoice creation, disconnect/reconnect, and failure cases have been tested. The scan endpoint syncs connected QuickBooks organizations, processes recurring invoices, runs subscription checks, and creates follow-up approval drafts. Review the affected organizations and recurring-invoice settings first.

In Render, confirm `CRON_SECRET` is set for the Aureon service. In the private GitHub repository, add an Actions secret named `AUREON_CRON_SECRET` with the same value. Never place this value in a URL, workflow file, source code, or chat. Then add the Actions repository variable `AUREON_SCAN_ENABLED=true` to enable the schedule. Remove or change the variable to any other value to disable it.

The runner script `scripts/run-cron-scan.mjs` also supports a local scheduler. It requires `AUREON_APP_URL`, `CRON_SECRET`, and `AUREON_SCAN_ENABLED=true`, uses HTTPS and the Bearer authorization header, follows returned batch cursors, and stops if the cursor stalls or exceeds the safety limit.

## Reliability and cost

GitHub permits scheduled workflows as often as every five minutes, but scheduled runs can be delayed or dropped during high load. The Aureon repository is private, so GitHub-hosted runner usage consumes the account's included Actions compute and may be billed after the included allowance is used. Check the billing budget and usage limits before enabling this schedule; the workflow is intentionally disabled by default.

The Render service is on the Free plan. Free web services can sleep after 15 minutes without inbound traffic and take about a minute to wake. A five-minute caller may keep it warm under normal timing, but scheduler delays can cause cold starts. Render describes Free instances as unsuitable for production applications. Do not treat this schedule as a guaranteed real-time job runner.
