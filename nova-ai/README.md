# Nova service

Nova is the small Python service used by the Aureon application for follow-up and summary endpoints. The current implementation uses deterministic, rule-based copy and heuristics; it does **not** require a Gemini or OpenAI API key. Aureon also has a TypeScript heuristic fallback if this service is offline.

## Local setup

1. From the Aureon repository root, install the Python dependencies:

   ```bash
   npm run nova:setup
   ```

   This installs Flask, Requests, Schedule, and python-dotenv from `requirements.txt`.

2. Configure the service environment and use the **same secret** in both processes:

   ```bash
   cp nova-ai/.env.example nova-ai/.env
   ```

   Generate a random secret (for example, with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), place it in `nova-ai/.env` as `NOVA_API_SECRET`, and place the exact same value in Aureon's root `.env.local` as `NOVA_AI_SECRET`. Do not commit either env file.

   `NOVA_AI_URL` in the root `.env.local` should be `http://localhost:8000`. `NEXTJS_URL` in `nova-ai/.env` should be `http://localhost:3000`.

3. Start the service in a terminal at the repo root:

   ```bash
   npm run nova:start
   ```

   It listens on `http://localhost:8000`. Health check: `GET http://localhost:8000/health`.

4. In another terminal, start Aureon with `npm run dev`.

## Current endpoints

- `POST /generate-followup`: prepare an invoice reminder subject/body and rationale.
- `POST /analyze-invoices`: summarize invoice risk.
- `POST /daily-report`: produce a short operations summary.
- `POST /explain-recommendation`: explain a rule-based recommendation.
- `GET /health`: report service health.

Requests from Aureon use the `x-nova-secret` header. Keep the service private and do not expose it publicly without HTTPS and appropriate network protections.

## Scheduling

Keep `NOVA_ENABLE_SCHEDULER=false`. The in-process scheduler can stop when the service exits and may race platform cron. Schedule the authenticated Aureon endpoint `/api/cron/scan` in the deployment platform instead.
