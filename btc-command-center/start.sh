#!/bin/sh
# Next.js escucha solo dentro del contenedor; FastAPI es lo único expuesto (con contraseña si APP_PASSWORD existe).
set -e
mkdir -p /data 2>/dev/null || true
cd /app/frontend && PORT=3000 HOSTNAME=127.0.0.1 node server.js &
cd /app/backend && exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*"
