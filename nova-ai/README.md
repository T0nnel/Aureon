# Nova AI Engine — Python Microservice

## Architecture
```
Next.js (port 3000)  →  HTTP POST  →  Nova AI Engine (port 8000)
                                            ↓
                                    Google Gemini 1.5 Flash
                                     (primary, free tier)
                                            ↓ fallback
                                       OpenAI GPT-4o-mini
                                            ↓ fallback
                                   Heuristic Generator (offline-safe)
```

## 1. Setup

```bash
# From the aureon/ project root:
npm run nova:setup
# or manually:
cd nova-ai
pip install -r requirements.txt
```

## 2. Get a Free Gemini API Key

1. Go to [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Sign in with Google → Create API Key
3. Copy the key (starts with `AIzaSy...`)

## 3. Configure Environment

```bash
cd nova-ai
cp .env.example .env
```

Edit `nova-ai/.env`:
```
GEMINI_API_KEY=AIzaSy...your_key_here...
NOVA_API_SECRET=aureon-nova-dev-secret-change-in-production
PORT=8000
```

## 4. Start the Service

```bash
# From project root:
npm run nova:start

# Or manually:
cd nova-ai && uvicorn main:app --reload --port 8000
```

The service will start at: **http://localhost:8000**

Health check: http://localhost:8000/health

## 5. API Endpoints

### `POST /generate-followup`
Generates AI payment reminder email.

```json
{
  "client_name": "Sarah Jenkins",
  "client_company": "Acme Corp",
  "invoice_number": "INV-1042",
  "amount_formatted": "$2,450.00 USD",
  "due_date": "2024-08-01",
  "days_overdue": 14,
  "urgency": "firm"
}
```

### `POST /analyze-invoices`
Risk assessment across all invoices.

### `POST /daily-report`
Generates a morning AI operations brief.

### `GET /health`
Returns service status and active LLM provider.

## 6. Provider Priority
1. **Google Gemini 1.5 Flash** — free tier, fastest, generous limits
2. **OpenAI GPT-4o-mini** — optional fallback (add `OPENAI_API_KEY` to `.env`)
3. **Heuristic Engine** — always-on, zero-cost, intelligent rule-based fallback

The Next.js app seamlessly falls back to the TypeScript heuristic if this service is offline.
