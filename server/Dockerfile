# Image whose /app/server/ota is carried forward when this build doesn't
# produce new OTA artifacts (BUILD_IOS_LIVE_UPDATE=false). CI passes the
# currently published :main server image, so a server-only release keeps
# serving the last OTA bundle instead of shipping an empty ota/ios and
# silently withdrawing it. The default (the base image) has no OTA dir, so
# local builds stay empty without needing registry access.
ARG OTA_PREVIOUS_IMAGE=node:24.24.0-slim
FROM ${OTA_PREVIOUS_IMAGE} AS ota-previous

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

# --- Stage 1: OTA artifact builder (needs Angular/Ionic devDependencies) ---
# No plain `npm run build` here: build-ios-live-update-artifacts.mjs runs its
# own ios-prod build into www/ios-ota, and only /app/ota leaves this stage.
FROM node:24.24.0-slim AS builder
WORKDIR /app
ENV HUSKY=0
RUN apt-get update && apt-get install -y --no-install-recommends zip && rm -rf /var/lib/apt/lists/*

COPY --from=manifests /manifests/ ./
COPY shared ./shared
COPY server/package.json ./server/package.json
RUN npm ci --ignore-scripts
# The OTA script reads the bundle's semver from here.
COPY package.json ./

COPY angular.json tsconfig.json tsconfig.app.json tsconfig.spec.json ionic.config.json capacitor.config.ts ./
COPY config ./config
COPY scripts ./scripts
COPY src ./src

ARG BUILD_IOS_LIVE_UPDATE=false
ARG IOS_OTA_NATIVE_BUILD_NUMBER
RUN --mount=type=secret,id=IOS_LIVE_UPDATE_PRIVATE_KEY,required=false \
    --mount=type=secret,id=IOS_BACKEND_ORIGIN_PROD,required=false \
    --mount=type=bind,from=ota-previous,target=/ota-previous \
  if [ "$BUILD_IOS_LIVE_UPDATE" = "true" ]; then \
    test -n "$IOS_OTA_NATIVE_BUILD_NUMBER" || { echo "IOS_OTA_NATIVE_BUILD_NUMBER required" >&2; exit 1; }; \
    test -s /run/secrets/IOS_LIVE_UPDATE_PRIVATE_KEY || { echo "IOS_LIVE_UPDATE_PRIVATE_KEY required" >&2; exit 1; }; \
    test -s /run/secrets/IOS_BACKEND_ORIGIN_PROD || { echo "IOS_BACKEND_ORIGIN_PROD required" >&2; exit 1; }; \
    export IOS_BACKEND_ORIGIN_PROD="$(tr -d '\r\n' < /run/secrets/IOS_BACKEND_ORIGIN_PROD)"; \
    export IOS_LIVE_UPDATE_PRIVATE_KEY_PATH="/run/secrets/IOS_LIVE_UPDATE_PRIVATE_KEY"; \
    node scripts/build-ios-live-update-artifacts.mjs; \
  else \
    mkdir -p ota/ios; \
    if [ -d /ota-previous/app/server/ota/ios ]; then \
      cp -a /ota-previous/app/server/ota/ios/. ota/ios/; \
    fi; \
  fi

# --- Stage 2: runtime ---
FROM node:24.24.0-slim
WORKDIR /app
ENV TZ=UTC HUSKY=0

COPY --from=manifests /manifests/ ./
COPY shared ./shared
COPY server/package.json ./server/package.json
# --ignore-scripts skips the root's husky "prepare" script (which would
# otherwise fail: husky itself is a devDependency, omitted here, so the
# `husky` binary doesn't exist to run). better-sqlite3 ships prebuilt
# native bindings for every platform in the package itself, so no build
# step is needed for it.
RUN npm ci --ignore-scripts --omit=dev
COPY package.json ./

COPY server/src ./server/src
COPY --from=builder /app/ota ./server/ota

WORKDIR /app/server
EXPOSE 3000
CMD ["npm", "run", "start"]
