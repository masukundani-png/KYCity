#!/usr/bin/env bash
# Throwaway local PostgreSQL cluster for migration/RLS tests (no Docker needed).
# Usage: pg_test_cluster.sh start|stop|reset ; DB: kyc_test on port 54329
set -euo pipefail
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DATA=${KYC_PGDATA:-/tmp/kyc_pgdata}
PORT=${KYC_PGPORT:-54329}
case "${1:-}" in
  start)
    if [ ! -d "$DATA" ]; then
      install -d -o postgres -g postgres "$DATA"
      su postgres -c "$PGBIN/initdb -D $DATA -A trust -E UTF8 >/dev/null"
    fi
    su postgres -c "$PGBIN/pg_ctl -D $DATA -o '-p $PORT -k /tmp' -l $DATA/log -w start" >/dev/null || true
    ;;
  stop) su postgres -c "$PGBIN/pg_ctl -D $DATA -m fast stop" >/dev/null || true ;;
  reset)
    psql -h /tmp -p "$PORT" -U postgres -d postgres -qc "drop database if exists kyc_test" 
    psql -h /tmp -p "$PORT" -U postgres -d postgres -qc "create database kyc_test"
    ;;
  *) echo "usage: $0 start|stop|reset"; exit 2 ;;
esac
