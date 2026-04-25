#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "[ERROR] please run as root" >&2
  exit 1
fi

APP_BASE_DIR="${APP_BASE_DIR:-/opt/pm-dashboard}"
APP_ROOT="${APP_ROOT:-$APP_BASE_DIR/current}"
RUN_USER="${RUN_USER:-pm-dashboard}"
SERVICE_NAME="${SERVICE_NAME:-pm-dashboard-backend}"
BACKUP_DIR="${BACKUP_DIR:-$APP_BASE_DIR/backups}"
DB_PATH="${DB_PATH:-$APP_BASE_DIR/shared/data/pm.db}"
HEALTHCHECK_SCRIPT="${HEALTHCHECK_SCRIPT:-$APP_ROOT/deploy/linux/healthcheck.sh}"
BOOTSTRAP_SCRIPT="${BOOTSTRAP_SCRIPT:-$APP_ROOT/deploy/linux/bootstrap.sh}"

DO_GIT_PULL="${DO_GIT_PULL:-1}"
GIT_REMOTE="${GIT_REMOTE:-origin}"
GIT_BRANCH="${GIT_BRANCH:-main}"
GIT_REF="${GIT_REF:-}"
RELOAD_NGINX="${RELOAD_NGINX:-1}"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "[ERROR] missing command: $1" >&2
    exit 1
  fi
}

run_as_app_user() {
  sudo -u "$RUN_USER" bash -lc "$1"
}

echo "[INFO] app root: $APP_ROOT"
echo "[INFO] run user: $RUN_USER"
echo "[INFO] service: $SERVICE_NAME"

require_cmd sudo
require_cmd systemctl
require_cmd cp
require_cmd date

if [ ! -d "$APP_ROOT" ]; then
  echo "[ERROR] app root not found: $APP_ROOT" >&2
  exit 1
fi

if [ ! -x "$BOOTSTRAP_SCRIPT" ]; then
  echo "[ERROR] bootstrap script not found or not executable: $BOOTSTRAP_SCRIPT" >&2
  exit 1
fi

if [ ! -x "$HEALTHCHECK_SCRIPT" ]; then
  echo "[ERROR] healthcheck script not found or not executable: $HEALTHCHECK_SCRIPT" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

if [ -f "$DB_PATH" ]; then
  BACKUP_FILE="$BACKUP_DIR/pm-$(date +%F-%H%M%S).db"
  cp "$DB_PATH" "$BACKUP_FILE"
  echo "[INFO] database backed up to $BACKUP_FILE"
else
  echo "[WARN] database file not found, skip backup: $DB_PATH"
fi

if [ "$DO_GIT_PULL" = "1" ]; then
  if [ -d "$APP_ROOT/.git" ]; then
    echo "[INFO] updating code from git"
    if [ -n "$GIT_REF" ]; then
      run_as_app_user "cd '$APP_ROOT' && git fetch '$GIT_REMOTE' '$GIT_REF' && git checkout FETCH_HEAD"
    else
      run_as_app_user "cd '$APP_ROOT' && git fetch '$GIT_REMOTE' '$GIT_BRANCH' && git checkout '$GIT_BRANCH' && git pull --ff-only '$GIT_REMOTE' '$GIT_BRANCH'"
    fi
  else
    echo "[WARN] .git not found under $APP_ROOT, skip git pull"
  fi
else
  echo "[INFO] DO_GIT_PULL=0, skip git pull"
fi

echo "[INFO] running bootstrap"
run_as_app_user "cd '$APP_ROOT' && APP_BASE_DIR='$APP_BASE_DIR' bash '$BOOTSTRAP_SCRIPT'"

echo "[INFO] restarting backend service"
systemctl restart "$SERVICE_NAME"

if [ "$RELOAD_NGINX" = "1" ]; then
  echo "[INFO] reloading nginx"
  systemctl reload nginx
else
  echo "[INFO] RELOAD_NGINX=0, skip nginx reload"
fi

echo "[INFO] running healthcheck"
bash "$HEALTHCHECK_SCRIPT"

echo "[INFO] release completed"
