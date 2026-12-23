FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Public settings are baked into the page at build time: Railway passes the service's
# variables of the same name as build arguments.
ARG NEXT_PUBLIC_PLATFORM_ID
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_TOKEN_MINT
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
EXPOSE 8080
CMD ["sh", "-c", "npx next start -p ${PORT:-8080}"]
