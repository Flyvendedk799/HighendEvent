#!/usr/bin/env bash
# Run with a dedicated database role and an encrypted, off-host BACKUP_DIR.
set -euo pipefail
umask 077
: "${DATABASE_URL:?Missing source database}" "${BACKUP_DIR:?Missing backup directory}"
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/alarent-$(date -u +%Y%m%dT%H%M%SZ).dump"
tmp=$(mktemp "$BACKUP_DIR/.pending.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
# libpq treats a URI in PGDATABASE as a literal database name. Pass the
# connection URI explicitly, keeping its password out of the process list.
python3 - "$tmp" <<'PYTHON'
import os, sys
from urllib.parse import urlsplit, unquote, parse_qsl, urlencode, urlunsplit

url = urlsplit(os.environ.pop("DATABASE_URL"))
if url.scheme not in ("postgres", "postgresql") or not url.hostname:
    raise SystemExit("Expected a PostgreSQL connection URI")
if url.password is not None:
    os.environ["PGPASSWORD"] = unquote(url.password)
params = []
for key, value in parse_qsl(url.query):
    if key == "password":
        os.environ["PGPASSWORD"] = value
    elif key not in ("schema", "connection_limit", "pool_timeout", "pgbouncer"):
        params.append((key, value))
host = url.netloc.rsplit("@", 1)[-1]
authority = (url.username + "@" if url.username else "") + host
source = urlunsplit((url.scheme, authority, url.path, urlencode(params), ""))
os.execvp("pg_dump", ["pg_dump", "--dbname=" + source, "--format=custom",
                     "--no-owner", "--no-acl", "--file=" + sys.argv[1]])
PYTHON
pg_restore --list "$tmp" >/dev/null
mv "$tmp" "$file"
printf 'Created %s\n' "$file"
