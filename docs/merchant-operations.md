# Running alarent with offline billing

## Upgrade

Back up PostgreSQL and test restoration before upgrading. Run `pnpm db:generate` and `pnpm db:deploy` before restarting the API, worker and web app. Use a private, persistent JWT secret. Existing shops retain their public visibility. New shops start as private drafts on a 14-day trial. Existing bookings keep their previous balances. The new journal starts at upgrade time and does not infer cash receipts from historic statuses. Reconcile any opening balances before posting payments for older bookings.

## First rental

1. Create a shop at `/signup`. In **Go live**, choose an industry, time zone and language. Applying a template creates missing categories and replaces the homepage draft.
2. Enter stock and rates under **Products** or upload a CSV using the downloadable template. CSV imports create new products in one transaction. Hourly rentals reserve the calendar day. Seven-day packages apply to complete weeks outside seasonal dates. Package sections add one unit of each selected product at its normal rate.
3. Set pickup details. For delivery, configure Mapbox, save a primary location with coordinates and review charges before enabling delivery. Review the agreement. Customers sign the displayed terms, which are kept with the booking.
4. Save the storefront design. Use **Test shop** to preview a private draft. A test booking creates a labelled record, skips collection and email and leaves inventory available. End preview before taking real bookings.
5. Publish the design, then publish the store. Maintenance or unpublishing hides the shop while staff retain access.

## Operations

- Register serials against stock under **Asset register**. QR codes open authenticated unit records. Allocate a unit to a matching reservation. Schedule cleaning and maintenance on that unit. Use product availability for whole-product blackouts.
- **Dispatch** groups the day's outbound and returning reservations by postcode. Open directions only when the address should be shared with the maps provider.
- Create a pending manual reservation to hold inventory for a quote. Open its invoice to issue a seven-day private link. Anyone with the link can sign. Share it directly with the intended renter. A change to the quote, acceptance or cancellation invalidates the link. Expiration leaves the reservation in place until staff cancel it.
- Owners and managers record offline receipts, costs, refunds and credits on the invoice. Use unique transaction references. A refund records cash leaving the business. A credit reduces the invoice. For returned rentals, record any damage before using deposit release. The release creates both the deposit credit and a record of the net refund. Make the actual payment externally.
- Print the booking document in the browser. Enable Redis and the worker for downloadable invoices, payment histories, packing lists and agreements. PDF responses are private. Use an isolated Redis deployment with access controls.
- **Accounts & activity** includes cash less entered costs. It is not accrual profit. For DKK, choose a UTC period, account mapping and starting voucher number. Review tax, deposits, receivables and overlapping periods before importing. See [e-conomic journal import](https://www.e-conomic.dk/support/artikler/import-af-posteringer-via-csv-i-e-conomic) and [Dinero CSV import](https://dinero.dk/support/import-af-filer-dinero/). These are file exchanges. No provider credentials are stored.

## Subscriptions

Keep `ALARENT_STRIPE_ENABLED=false`. The app takes no card payments, creates no remote subscriptions and rejects Stripe webhooks. A merchant can request a plan change or withdraw it. Operators review requests under the platform tenant record, approve the plan, adjust commission in basis points and record payment status. Marking an account past due queues an owner reminder. Reconcile offline and update the status after payment. Trial expiry is informational. Cancellation and suspension are separate controls. Commission is a configuration value, never a transfer.

## Infrastructure

- Run the worker with Redis and SMTP or Resend for welcome, password recovery and rental email. Set `ALARENT_REMINDERS=true` to schedule pickup, delivery, balance, return and overdue notices. Check failed jobs before retrying.
- Point verified custom domains at the TLS edge. Adapt the private API and web upstreams in `deploy/Caddyfile` and persist Caddy certificate storage. Set the worker's `TLS_EDGE_HOST` to that edge. Certificate requests require a verified domain on an unsuspended tenant. The worker tests TLS using the tenant hostname before marking it active.
- Monitor the API health response for a degraded database and collect structured HTTP warnings for 5xx responses and requests over two seconds. Use the response request ID to correlate errors. Alert on worker failures and missing backup runs.
- Install the backup service and timer templates with a dedicated OS account, PostgreSQL client tools and an encrypted, off-host backup directory. Set DATABASE_URL and BACKUP_DIR in the restricted environment file. Configure storage retention independently. Exercise `scripts/restore-drill.sh path/to/file.dump` with PGHOST, PGPORT and PGUSER pointing at an isolated recovery cluster. It creates and removes a temporary database. Back up uploaded media separately.
- To test, use a fresh local database, start the API with no provider credentials and run `ALARENT_TEST_DB=1 node scripts/test-merchant-flow.mjs`. Set TEST_API_URL for a different loopback port. This writes disposable stores. The browser test uses a localhost subdomain.
