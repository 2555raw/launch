# Imagen única para Railway: FastAPI (puerta pública, API y WebSocket) + Next.js (web) en el mismo contenedor.
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
COPY --from=web /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/app backend/app
COPY --from=web /web/.next/standalone frontend/
COPY --from=web /web/.next/static frontend/.next/static
COPY --from=web /web/public frontend/public
COPY start.sh ./
ENV SERVE_FRONTEND=true RUN_MONITOR=true PYTHONUNBUFFERED=1
CMD ["sh", "start.sh"]
