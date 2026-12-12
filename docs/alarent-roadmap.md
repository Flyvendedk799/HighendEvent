# alarent for rental companies

A rental company should be able to open its own shop, accept a dated booking and manage the return without help from the platform operator. Measure activation by time from signup to the first published, stocked rental and then to the first customer booking. Track test bookings separately from paid ones.

## 1. Get a merchant to a first booking

Staff work from the platform host. Owners choose an industry and locale, create or import inventory, configure pickup and delivery and sign off on their terms. New stores remain private until publication. Test bookings run against a signed preview and stay out of inventory and the journal.

Measure time to the first live product and first real rental separately. Run the two-shop integration test against a disposable PostgreSQL database and the browser test across both hosts.

## 2. Let a merchant build a distinct shop

The builder stores draft and published designs separately, with templates, media, navigation, typography and reusable sections. Verify custom domain issuance on the configured TLS edge before offering it to merchants. Retain the platform subdomain as a fallback.

## 3. Run a rental from reservation to return

Use serial labels, dispatch, maintenance windows, signed agreements and the offline journal. Verify simultaneous requests for the last unit and a damaged return with a partial deposit refund. Hourly rates currently hold a full inventory day. Finer time slots require timestamp-based capacity checks throughout the system.

## 4. Make the platform self-service at scale

Billing is intentionally offline. Owners can request changes. Operators reconcile payments and approve plans. Hosted card checkout, provider-managed payment recovery and automatic commission transfers are deferred until the payment connection is authorized. File exports support accounting handoff. Two-way provider integrations and external developer access remain separate work.

See [merchant operations](merchant-operations.md) for deployment settings, limitations and verification.
