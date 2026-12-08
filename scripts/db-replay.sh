#!/usr/bin/env bash
# Replay every migration in order against a throwaway local Postgres database.
# Usage: PGHOST=/tmp PGPORT=5433 PGUSER=postgres scripts/db-replay.sh [dbname]
# Exits non-zero on the first failing migration and prints which one.
set -uo pipefail
DB="${1:-dream_replay}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB" || exit 1
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/local/00-shim.sql || { echo "shim failed"; exit 1; }
for f in $(ls supabase/migrations/*.sql | sort); do
  if ! out=$(psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f" 2>&1); then
    echo "FAILED: $f"; echo "$out" | grep -E "ERROR|LINE" | head -5; exit 1
  fi
done
echo "OK: $(ls supabase/migrations/*.sql | wc -l) migrations applied to $DB"
