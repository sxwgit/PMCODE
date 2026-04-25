#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APP_BASE_DIR="${APP_BASE_DIR:-/opt/pm-dashboard}"
SHARED_DIR="${SHARED_DIR:-$APP_BASE_DIR/shared}"
DATA_DIR="$SHARED_DIR/data"
LOG_DIR="$SHARED_DIR/logs"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "[ERROR] missing command: $1" >&2
    exit 1
  fi
}

echo "[INFO] root dir: $ROOT_DIR"
echo "[INFO] shared dir: $SHARED_DIR"

require_cmd python3
require_cmd node
require_cmd pnpm
require_cmd uv

mkdir -p "$DATA_DIR" "$LOG_DIR"

if [ -L "$ROOT_DIR/server/data" ]; then
  echo "[INFO] server/data is already a symlink"
else
  if [ -d "$ROOT_DIR/server/data" ]; then
    echo "[INFO] migrating existing server/data contents into shared data dir"
    cp -a "$ROOT_DIR/server/data/." "$DATA_DIR/" 2>/dev/null || true
    rm -rf "$ROOT_DIR/server/data"
  fi
  ln -sfn "$DATA_DIR" "$ROOT_DIR/server/data"
fi

echo "[INFO] installing frontend dependencies"
cd "$ROOT_DIR"
pnpm install --frozen-lockfile

echo "[INFO] installing backend dependencies"
cd "$ROOT_DIR/server"
uv sync

echo "[INFO] building frontend"
cd "$ROOT_DIR"
pnpm --filter client build

echo "[INFO] running backend compile check"
cd "$ROOT_DIR/server"
.venv/bin/python -m compileall app

echo "[INFO] bootstrap completed"
echo "[INFO] frontend dist: $ROOT_DIR/client/dist"
echo "[INFO] backend venv: $ROOT_DIR/server/.venv"
echo "[INFO] sqlite data dir: $DATA_DIR"
