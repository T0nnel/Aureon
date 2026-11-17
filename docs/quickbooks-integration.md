# QuickBooks Online Integration for Aureon

## Architecture Overview

Aureon integrates with QuickBooks Online via a secure OAuth 2.0 flow. QuickBooks acts purely as a read-only external data provider. The data is fetched, normalized, and then consumed by Aureon's Financial Intelligence Engine to populate dashboards and drive Nova's AI recommendations.

```text
QuickBooks Online
       ↓
Integration Layer (OAuth & API Client)
       ↓
Data Normalization Layer (Provider Abstraction)
       ↓
Aureon Database (Idempotent Sync)
       ↓
Financial Intelligence Engine
       ↓
Nova AI Recommendations
```

## Security Decisions

1. **Read-Only Access:** The integration is scoped only for read access. We do not write data back to QuickBooks to prevent unintended accounting changes.
2. **Server-Side Token Handling:** All access tokens and refresh tokens are handled securely on the backend. No tokens are exposed to the browser.
3. **Token Encryption:** Tokens are stored encrypted at rest using AES-256-GCM. The encryption key is managed via the `INTEGRATION_ENCRYPTION_KEY` environment variable.
4. **State Parameter:** CSRF protection during the OAuth flow is implemented using a cryptographically secure `state` parameter containing the organization ID and a nonce.
5. **Idempotent Sync:** Repeated syncs will gracefully update existing synced data (matched via `externalId`) rather than duplicating it.

## OAuth Flow

1. User clicks **Connect QuickBooks** on the Integrations settings page.
2. The user is redirected to `/api/integrations/quickbooks/connect`, which builds the secure OAuth authorization URL and redirects to Intuit.
3. User authorizes Aureon within Intuit's interface.
4. Intuit redirects back to `/api/integrations/quickbooks/callback` with an authorization code.
5. The callback endpoint exchanges the code for an access token and refresh token, encrypts them, and stores the integration record in the database.
6. The user is redirected back to the Integrations page, where they can click **Sync Now**.

## Required Environment Variables

Add the following to your `.env` or `.env.local` file:

```env
# QuickBooks Credentials
QUICKBOOKS_CLIENT_ID=your_client_id_here
QUICKBOOKS_CLIENT_SECRET=your_client_secret_here
QUICKBOOKS_REDIRECT_URI=http://localhost:3000/api/integrations/quickbooks/callback
QUICKBOOKS_ENVIRONMENT=sandbox # use 'production' for live apps

# Security (Must be 32 bytes for AES-256)
INTEGRATION_ENCRYPTION_KEY=your_32_byte_secure_encryption_key_here
```

## How to Configure QuickBooks Developer Credentials

1. Go to the [Intuit Developer Portal](https://developer.intuit.com/).
2. Create an account and navigate to the Dashboard.
3. Click **Create an app** -> **QuickBooks Online and Payments**.
4. Navigate to **Keys & OAuth** under the Development or Production environment.
5. Copy the **Client ID** and **Client Secret**.
6. In the **Redirect URIs** section, add your callback URL (e.g., `http://localhost:3000/api/integrations/quickbooks/callback`).

## Sync Behavior

- **Manual Sync:** Users can trigger a sync manually via the **Sync Now** button in the Integrations UI.
- **Scheduled Sync:** Automatically occurs during the daily Nova AI cron job (`/api/cron/scan`). The system will proactively fetch updated invoices and clients from QuickBooks before generating recommendations.
- **Data Conflict Strategy:** QuickBooks is treated as the source of truth for records it created. Fields updated by QuickBooks will overwrite local changes to those specific fields, but Aureon-specific metadata (like follow-up status) is preserved.

## Disconnect Behavior

When a user clicks **Disconnect**:
- The integration status is set to `disconnected`.
- The encrypted access and refresh tokens are set to `null` and destroyed.
- Previously imported historical data is **not** deleted, preserving Aureon's intelligence history.

## Known Limitations

- **Webhooks:** Currently, real-time webhooks are not implemented. Changes in QuickBooks will reflect in Aureon upon the next manual or scheduled sync.
- **Partial Payments:** While the API client is capable of fetching payments, complex partial payment mapping may require further normalization logic depending on specific Intuit accounting practices.
