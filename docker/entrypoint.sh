#!/usr/bin/env bash
# Boot sequence for the container: wait for Postgres, bring the schema up to
# date, load the demo household, then hand over to uvicorn.
#
# Everything here is safe to re-run: migrations are idempotent by design and
# the seed checks for existing rows before inserting.
set -euo pipefail

DB_HOST="${DB_HOST:-db}"
DB_PORT="${DB_PORT:-5432}"

echo "[boot] waiting for Postgres at ${DB_HOST}:${DB_PORT} ..."
for attempt in $(seq 1 60); do
  if nc -z "${DB_HOST}" "${DB_PORT}" 2>/dev/null; then
    echo "[boot] Postgres is accepting connections"
    break
  fi
  if [ "${attempt}" -eq 60 ]; then
    echo "[boot] ERROR: Postgres did not come up within 60s" >&2
    exit 1
  fi
  sleep 1
done

echo "[boot] applying database migrations ..."
alembic upgrade head

echo "[boot] seeding the demo household ..."
# A seed failure must not stop the app from starting — a reviewer still needs
# to see the main screen even if the demo data could not be written.
if python -m scripts.seed; then
  echo "[boot] seed complete"
else
  echo "[boot] WARNING: seed failed, starting anyway" >&2
fi

if [ -z "${GROQ_API_KEY:-}" ]; then
  echo "[boot] GROQ_API_KEY not set - using rule-based decisions and browser speech recognition"
else
  echo "[boot] GROQ_API_KEY detected - Whisper transcription and LLM proposals enabled"
fi

echo "[boot] starting: $*"
exec "$@"
