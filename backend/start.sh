#!/bin/sh
# Brings the database up to date, then starts the one process Kaigo needs.
set -e
alembic -c backend/alembic.ini upgrade head
if [ "$DEMO_MODE" = "true" ]; then
  python -m backend.scripts.seed
fi
# --no-access-log: main.py logs requests itself, without their query strings.
exec uvicorn backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-access-log
