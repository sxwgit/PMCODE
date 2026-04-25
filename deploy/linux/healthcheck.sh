#!/usr/bin/env bash
set -euo pipefail

BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:3001/api/v1/health}"
FRONTEND_URL="${FRONTEND_URL:-http://127.0.0.1/}"

echo "[INFO] checking backend: $BACKEND_URL"
BACKEND_BODY="$(curl -fsS "$BACKEND_URL")"
echo "[INFO] backend health: $BACKEND_BODY"

echo "[INFO] checking frontend: $FRONTEND_URL"
FRONTEND_STATUS="$(curl -I -s "$FRONTEND_URL" | head -n 1)"
echo "[INFO] frontend http: $FRONTEND_STATUS"

echo "[INFO] healthcheck completed"
