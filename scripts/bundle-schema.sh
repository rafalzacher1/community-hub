#!/usr/bin/env bash
# Concatenate schema/tables/*.sql into root schema.sql (Wrangler single-file apply).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/schema.sql"
{
  printf '%s\n\n' "-- Schema compatible with SQLite and Cloudflare D1 (same SQL works in both)"
  printf '%s\n\n' "-- Source of truth: schema/tables/*.sql — run: pnpm run db:bundle-schema"
  shopt -s nullglob
  for f in "$ROOT"/schema/tables/*.sql; do
    printf '%s\n' "-- >>> $(basename "$f") <<<"
    cat "$f"
    printf '\n\n'
  done
} > "$OUT"
echo "Wrote $OUT"
