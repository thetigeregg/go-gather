# --- Dependency manifests with the release version pinned ---
# Every release bumps "version" in package.json and package-lock.json. Copying
# them as-is would invalidate the npm ci layers below on every release, so
# installs run from copies with the version set to 0.0.0: they stay
# byte-identical (and the install layers cached) until dependencies change.
# The real package.json is copied in after each install.
FROM node:24.24.0-slim AS manifests
WORKDIR /manifests
COPY package.json package-lock.json ./
RUN node -e 'const fs = require("node:fs"); \
  for (const file of ["package.json", "package-lock.json"]) { \
    const json = JSON.parse(fs.readFileSync(file, "utf8")); \
    json.version = "0.0.0"; \
    if (json.packages && json.packages[""]) json.packages[""].version = "0.0.0"; \
    fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n"); \
  }'

# --- Stage 1: web builder ---
FROM node:24.24.0-slim AS builder
WORKDIR /app
ENV HUSKY=0

COPY --from=manifests /manifests/ ./
COPY shared ./shared
COPY server/package.json ./server/package.json
RUN npm ci --ignore-scripts
COPY package.json ./

COPY angular.json tsconfig.json tsconfig.app.json tsconfig.spec.json ionic.config.json capacitor.config.ts ./
COPY src ./src
RUN npm run build

# --- Stage 2: runtime ---
FROM caddy:2.11-alpine
ENV TZ=UTC

COPY edge/Caddyfile /etc/caddy/Caddyfile
# Fail the image build (PR CI builds this image without pushing) rather than
# ship a Caddyfile that crash-loops the container on the NAS.
RUN caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
COPY --from=builder /app/www /srv

EXPOSE 8080
