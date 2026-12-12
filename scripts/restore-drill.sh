#!/usr/bin/env bash
# Always restore to a fresh temporary database on an isolated test cluster.
set -euo pipefail
: "${PGHOST:?Specify an isolated recovery host}" "${1:?Supply a backup file}"
unset PGDATABASE DATABASE_URL
db="alarent_drill_$(date +%s)_$$"
createdb "$db"
trap 'dropdb "$db"' EXIT
pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d "$db" "$1"
psql -X -v ON_ERROR_STOP=1 -d "$db" -c 'SELECT count(*) FROM "Tenant"; SELECT count(*) FROM "Booking"; SELECT count(*) FROM "BillingEvent";'
