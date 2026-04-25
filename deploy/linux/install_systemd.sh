#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "[ERROR] please run as root" >&2
  exit 1
fi

APP_ROOT="${APP_ROOT:-/opt/pm-dashboard/current}"
SERVICE_NAME="${SERVICE_NAME:-pm-dashboard-backend}"
RUN_USER="${RUN_USER:-pm-dashboard}"
RUN_GROUP="${RUN_GROUP:-$RUN_USER}"
WORKDIR="$APP_ROOT/server"
PYTHON_BIN="$WORKDIR/.venv/bin/python"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"

if [ ! -x "$PYTHON_BIN" ]; then
  echo "[ERROR] backend venv python not found: $PYTHON_BIN" >&2
  echo "[ERROR] run deploy/linux/bootstrap.sh first" >&2
  exit 1
fi

cat >"$SERVICE_FILE" <<EOF
[Unit]
Description=PM Dashboard Backend
After=network.target

[Service]
Type=simple
User=$RUN_USER
Group=$RUN_GROUP
WorkingDirectory=$WORKDIR
Environment=PYTHONUNBUFFERED=1
ExecStart=$PYTHON_BIN -m uvicorn app.main:app --host 127.0.0.1 --port 3001
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

chmod 644 "$SERVICE_FILE"
echo "[INFO] systemd service written to $SERVICE_FILE"
echo "[INFO] next steps:"
echo "  systemctl daemon-reload"
echo "  systemctl enable --now $SERVICE_NAME"
