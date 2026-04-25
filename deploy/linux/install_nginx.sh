#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "[ERROR] please run as root" >&2
  exit 1
fi

APP_ROOT="${APP_ROOT:-/opt/pm-dashboard/current}"
SERVER_NAME="${SERVER_NAME:-_}"
BACKEND_UPSTREAM="${BACKEND_UPSTREAM:-127.0.0.1:3001}"
NGINX_SITE_PATH="${NGINX_SITE_PATH:-/etc/nginx/conf.d/pm-dashboard.conf}"
FRONTEND_ROOT="$APP_ROOT/client/dist"

if [ ! -d "$FRONTEND_ROOT" ]; then
  echo "[ERROR] frontend dist directory not found: $FRONTEND_ROOT" >&2
  echo "[ERROR] run deploy/linux/bootstrap.sh first" >&2
  exit 1
fi

cat >"$NGINX_SITE_PATH" <<EOF
server {
    listen 80;
    server_name $SERVER_NAME;

    root $FRONTEND_ROOT;
    index index.html;

    location /api/ {
        proxy_pass http://$BACKEND_UPSTREAM;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

chmod 644 "$NGINX_SITE_PATH"
echo "[INFO] nginx config written to $NGINX_SITE_PATH"
echo "[INFO] next steps:"
echo "  nginx -t"
echo "  systemctl enable --now nginx"
echo "  systemctl reload nginx"
