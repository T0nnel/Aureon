# Aureon invoice delivery behavior

## Implementation

Keep manual invoice creation local and describe the existing QuickBooks boundary accurately. QuickBooks sync continues to import company information, customers, and invoice summary records; it does not claim to synchronize every entity or all records because it has no pagination. Recurring invoices remain the only creation path that posts invoice records to QuickBooks.

For recurring invoices, obtain the QuickBooks customer-facing `InvoiceLink` after creating the QuickBooks invoice. Include that URL in the approval card and in the first customer email. Require an authenticated finance-role user to review and approve the first send for a recurring schedule. If automatic follow-on delivery is enabled for that schedule, send subsequent invoice emails only after a prior `send_invoice` approval was successfully sent for the same schedule and to the current client email address. If the recipient changes, no prior approval exists, the QuickBooks link is unavailable, or email delivery cannot be confirmed, do not auto-send. Claim invoice state atomically before provider calls; do not automatically retry an ambiguous send.

Use the existing Resend helper and demo-mode simulation; never use live provider calls in tests. Keep the change additive using existing persisted `autoSend` and approval records, with no schema migration. Update customer-facing copy to disclose the first-review and later-auto-send behavior. Native and shared buttons show a pointer only when enabled.

## Project structure

- `src/components/ui/button.tsx` and `src/app/globals.css`: shared and native button cursor styling.
- `src/lib/integrations/providers/quickbooks.ts`: retrieve the QuickBooks hosted invoice link.
- `src/lib/recurring-cron.ts`: create recurring invoices in QuickBooks; queue first-review emails or automatically send later invoices under the approved conditions.
- `src/app/dashboard/approvals/actions.ts` and `approval-card.tsx`: review, display link, send once, and record first successful authorization.
- `src/lib/follow-up.ts`, `src/lib/approval-safety.ts`, and tests: preserve message/link parsing and constrain send transitions.
- `src/app/dashboard/recurring-invoices/new/setup-client.tsx` and API: disclose first-send review; the API blocks pre-approval auto-send selection.
- `src/app/security/page.tsx` and `src/app/terms/page.tsx`: keep customer-facing safety claims accurate.

## Design

Reuse Aureon’s existing dashboard visual language: pragmatic finance-console layout, compact cards, established indigo/neutral colors, and direct labels. Add clear first-review/follow-on-send copy and a visible invoice-link treatment inside the existing approval card; do not introduce a new visual system.
