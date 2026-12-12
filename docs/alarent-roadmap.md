# alarent for rental companies

A rental company should be able to open its own shop, accept a dated booking and manage the return without help from the platform operator. Measure activation by time from signup to the first published, stocked rental and then to the first customer booking. Track test bookings separately from paid ones.

## 1. Get a merchant to a first booking

The signup action signs the owner in on the platform host. The API tenant interceptor can bind authenticated calls, but public catalog reads need a host or slug. Keep staff on the platform host and route storefront previews to the shop. Exercise both hosts in the same test.

This PR starts with an editable Rentals category, pickup enabled, delivery off and no sample inventory. The catalog service inherits store currency when none is specified. The go-live checklist points to the next required action and checks stock, daily rate, active category, payment setup and delivery origin when applicable. It guides publication and does not hide a storefront.

Release check: create two independent stores, publish a product in each, book one through checkout and verify the booking appears only in its owner's console. Repeat with Stripe test credentials and verify the connected account receives the expected amount before enabling real payments. The local browser test uses the payment stub.

Next, validate country, timezone and locale choices with the owner, add address lookup with manual coordinate correction, and collect activation events. Verify payment routing for disconnected shops before promoting public links.

## 2. Let a merchant build a distinct shop

The theme editor and ThemeTokens currently expose one signal colour. Use the existing media library and CMS to add accessible presets, fonts and configurable homepage sections with draft previews. Complete certificate provisioning in the domain worker before promising custom-domain launches.

Exit when two shops can independently publish different layouts, branding and rental terms, and a verified domain serves the correct shop over HTTPS.

## 3. Run a rental from reservation to return

Build on the availability engine, booking statuses and calendar. Test concurrent holds and buffer days first. Carry discounts through checkout, add rental agreements and packing sheets to the PDF worker, then reconcile balances, damage charges and deposit refunds. Follow with unit-level tracking and seasonal pricing where the existing schema supports them.

Exit when staff can check out, extend and return an item, reconcile the payment and see precisely when it becomes available again.

## 4. Make the platform self-service at scale

Replace the billing service's subscription stub and the plan card's contact prompt with hosted subscription checkout and a billing portal. Reconcile plan changes from idempotent webhooks, enforce limits on every publication path and preserve inventory on downgrade. Add scoped API keys and webhook management after tenant isolation tests cover each resource.

Exit when an owner can upgrade, resolve a failed payment and downgrade without operator intervention or loss of bookings.
