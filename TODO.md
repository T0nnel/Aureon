# TODO

- [x] **Show pointer cursors on enabled buttons.** “Add a cursor pointer for all buttons.” Disabled buttons remain non-interactive.
- [x] **Accurately confirm current QuickBooks behavior.** The sync imports company info and a limited set of customer/invoice fields, without pagination; payment retrieval exists but is not active. Manual invoices remain local; recurring invoice processing creates QuickBooks invoices.
- [x] **Add reviewed-first, automatic-follow-on recurring invoice email.** The first recurring-invoice email is queued for human review and includes the QuickBooks invoice link. Only a real, successful human-approved send for that same schedule can enable later automatic emails, and only to the same current recipient with a valid link. Manual invoice creation remains local. Unavailable links/recipients block sends, and uncertain provider sends are not retried automatically.
- [x] **Keep product safety disclosures accurate.** Setup, demo, security, and terms copy now describe first-send review and conditional automatic follow-on sends.
