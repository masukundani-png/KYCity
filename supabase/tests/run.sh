#!/usr/bin/env bash
# Applies shim + all migrations to a fresh throwaway database and runs the SQL test suite.
# Usage (from repo root): supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT=${KYC_PGPORT:-54329}
PSQL="psql -h /tmp -p $PORT -U postgres -d kyc_test -v ON_ERROR_STOP=1 -q"
supabase/tests/pg_test_cluster.sh start; sleep 1
supabase/tests/pg_test_cluster.sh reset 2>&1 | grep -v NOTICE || true
$PSQL -f supabase/tests/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do
  echo "applying $f"
  $PSQL -1 -f "$f" 2>&1 | grep -v -E "ivfflat|^DETAIL|^HINT|does not exist, skipping" || true
  # fail loudly if the migration itself failed
  test "${PIPESTATUS[0]}" -eq 0
done
if [ -f supabase/seed.sql ]; then $PSQL -f supabase/seed.sql; fi
PASS=0
for f in supabase/tests/01_rls_and_workflow.test.sql supabase/tests/02_library_search.test.sql supabase/tests/03_staff_and_retrieval.test.sql; do
  OUT=$($PSQL -f "$f" 2>&1) || { echo "$OUT" | grep -m2 -A4 -E "ERROR" ; echo "$OUT" | tail -5; echo "DATABASE TESTS FAILED in $f"; exit 1; }
  echo "$OUT" | grep -E "ALL .* TESTS PASSED" >/dev/null || { echo "$OUT" | grep -m2 -A4 -E "ERROR" ; echo "$OUT" | tail -5; echo "DATABASE TESTS FAILED in $f"; exit 1; }
  PASS=$((PASS + $(echo "$OUT" | grep -c "NOTICE:  ok - " || true)))
done
echo "database tests passed: $PASS assertions"
