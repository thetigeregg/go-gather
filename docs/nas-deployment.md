# NAS Deployment (Synology + Docker + Tailscale)

A self-hosted deployment on your own NAS via Docker + Tailscale. Architecture is intentionally minimal: two deployable services — `server` (the Fastify API, SQLite for storage) and `edge` (a Caddy container serving the built Angular web app and reverse-proxying `/api`, `/images` and `/ota` to `server`) — no separate worker/scraper/backup containers.

`edge` exists to serve the app in a browser. The native iOS app can talk to either `server` directly or to `edge`: `edge` forwards `/api`, `/images` and `/ota` (OTA live-update manifests and bundles), so a Tailscale hostname pointed at `edge` still serves everything the iOS app needs.

## 1. Persistent directory

Create these directories on your NAS host:

- `nas-data/server-data` — the SQLite database (`gogather.db`, `-wal`, `-shm`) and the cached PokeAPI sprite images (`images/`).
- `nas-data/server-backups` — JSON user-data backups (see section 4).
- `nas-data/server-config/sync-overrides.json` — hand-edited data overrides (Dynamax/Gigantamax dex lists, region-form asset backfills, etc.); seed it once before first start (see "Data overrides" below).
- `nas-secrets` — plain files bind-mounted read-only into the container at `/run/secrets`, one file per secret (e.g. `firebase_service_account_json` — see "Push notifications" below). No Docker Compose `secrets:` construct involved, just a host directory.

## 2. Confirm the images exist

CI already publishes `ghcr.io/thetigeregg/go-gather-server` and `ghcr.io/thetigeregg/go-gather-edge` on every push to `main` that touches their respective paths (see `.github/workflows/release-publish.yml`'s `publish_server_image` and `publish_edge_image` jobs). Confirm both are reachable before deploying:

```bash
docker manifest inspect ghcr.io/thetigeregg/go-gather-server:main
docker manifest inspect ghcr.io/thetigeregg/go-gather-edge:main
```

Both images are **amd64-only**. This is fine for a Synology DS920+ (Intel Celeron J4125, x86_64) — if you ever deploy to an ARM-based NAS, `publish_server_image`/`publish_edge_image` would need a multi-arch (`linux/amd64,linux/arm64`) build first.

## 3. Deploy

`docker-compose.yml` joins an external Docker network, `flarenet`, which must exist or the deploy fails, even with the solver proxy fallback off. Deploy the solver proxy stack first (see "Solver proxy fallback" below), or if you don't use it, run `docker network create flarenet` once.

Use `docker-compose.yml` from the repo root — either upload/point Portainer at it, or run directly on the NAS:

```bash
NAS_DATA_ROOT=/volume1/docker/go-gather docker compose up -d
docker compose ps
```

Env vars (all optional, shown with their defaults):

- `SERVER_IMAGE` (default `ghcr.io/thetigeregg/go-gather-server:main`)
- `SERVER_PORT` (default `3000`) — host port the API is published on
- `EDGE_IMAGE` (default `ghcr.io/thetigeregg/go-gather-edge:main`)
- `EDGE_PORT` (default `8080`) — host port the web app is published on
- `NAS_DATA_ROOT` (default `./nas-data`) — absolute host path recommended for real deployments, e.g. `/volume1/docker/go-gather`
- `TZ` (default `Europe/Zurich`)
- `SYNC_CATALOG_INTERVAL_HOURS` (default `24`), `SYNC_CALENDAR_EVENTS_INTERVAL_HOURS` (default `6`), `SYNC_SEASON_INTERVAL_HOURS` (default `6`), `SYNC_POKEMON_STATS_INTERVAL_HOURS` (default `24`) — see section 4
- `SYNC_CATALOG_RETRY_HOURS` (default `2`) — after a catalog sync that fails or leaves a Bulbapedia dataset failing or stale, run it again this many hours later instead of waiting out `SYNC_CATALOG_INTERVAL_HOURS`. The wait doubles after each failed follow-up (2h, 4h, 8h, …) until a run is healthy, and a follow-up is skipped when it would land within one wait of the next scheduled run, so a lasting failure adds at most a few runs a day
- `BACKUP_AFTER_N_MODIFICATIONS` (default `0`, disabled) — see "Automatic backups" below
- `SECRETS_HOST_DIR` (default `./nas-secrets`) — see section 1
- `NOTIFICATION_CHECK_INTERVAL_MINUTES` (default `2`) — how often the server checks for due calendar-event push notifications
- `NOTIFICATION_MULTI_DAY_MAX_SPAN_DAYS` (default `4`) — longest multi-day event, in local days (a final partial day that ends before the event's daily start doesn't count), that also gets a reminder on each day after its first (when "Remind me each day of short multi-day events" is on in the app's Settings); longer events only get the start-day notification
- `SOLVER_PROXY_ENABLED` (default `false`), `SOLVER_PROXY_URL` (default `http://flaresolverr:8191`) — see "Release data from Bulbapedia" below. The older `FLARESOLVERR_ENABLED` / `FLARESOLVERR_URL` names still work as fallbacks

## 4. First-time data bootstrap

The database and image cache start empty. The server syncs all four data feeds (Pokémon catalog, calendar events, season, Pokémon stats) automatically once at startup and then again on its own recurring interval per feed (`scheduled-sync.ts`), with early follow-ups after a failed catalog sync (`SYNC_CATALOG_RETRY_HOURS`) — so a fresh container populates itself within moments of first starting, no manual step required.

**Option A — copy existing data** (recommended, avoids re-hitting PokeAPI for the catalog's sprite backfill): copy your Mac's already-populated `server/data/` directory (contains the full catalog DB + ~3,600 cached sprites) into `${NAS_DATA_ROOT}/server-data` before first starting the container.

**Option B — force an immediate sync** (e.g. right after a fresh deploy, without waiting for the next interval), once the container is running:

```bash
docker compose exec server npm run sync                    # catalog
docker compose exec server npm run sync:calendar-events
docker compose exec server npm run sync:season
docker compose exec server npm run sync:pokemon-stats
```

These are the same standalone scripts `scheduled-sync.ts` calls in-process — running them manually just forces an immediate refresh instead of waiting for the next scheduled tick.

### Automatic backups

The server also writes its own user-data backup (`user_progress`/`user_settings` — catch status, excluded-pattern filters, tags, preset queries) to `${NAS_DATA_ROOT}/server-backups` on every startup, in the exact same JSON format and `go-gather-backup-<timestamp>.json` filename scheme as the app's own Settings → Export Data button (`server/src/backup.ts`). No retention/pruning is applied — files accumulate indefinitely, so periodically clean out old ones if disk space matters.

Set `BACKUP_AFTER_N_MODIFICATIONS` to also trigger a backup after that many catch add/remove operations, independent of the startup backup — e.g. `BACKUP_AFTER_N_MODIFICATIONS=25` backs up again every 25 catches/uncatches. Left at the default `0`, only the startup backup runs.

### Data overrides

`server/src/sync-overrides.json` (see its own `_readme` field for full details) is bind-mounted from `${NAS_DATA_ROOT:-./nas-data}/server-config/sync-overrides.json` so it can be hand-edited on the NAS without rebuilding or redeploying the image — both `npm run sync` and the `/api/search-config` route re-read it fresh on every use. Docker creates an empty _directory_ at the host path if no file exists there yet, which breaks the server on startup, so it must be seeded once:

1. Before first `docker compose up`, copy the repo's default from `server/src/sync-overrides.json` to `${NAS_DATA_ROOT:-./nas-data}/server-config/sync-overrides.json` on the host.
2. After that, edit the host copy directly — changes take effect immediately (a sync-triggering change needs `npm run sync` to run again; `costumeGenderEnabled` takes effect on the very next `/api/search-config` request).

Note the tracked copy in the repo and the host copy are now independent: future edits committed to `server/src/sync-overrides.json` won't reach a NAS that already has its own seeded host file unless you manually port them over.

### Release data from Bulbapedia

Which species, regional and alternate forms, Mega/Primal forms, Dynamax/Gigantamax Pokemon and shinies have been released, and when, is read from [Bulbapedia](https://bulbapedia.bulbagarden.net/) (`server/src/bulbapedia.ts`) at the start of every catalog sync — three page requests: the Dynamax page, the availability list and the shiny list — so the server needs outbound HTTPS access to `bulbapedia.bulbagarden.net` alongside pokemon-go-api and PokeAPI. Each dataset's last good parse is saved in the `availability_sources` table (`server/src/availability-store.ts`), and the catalog sync builds from that saved data:

- Every catalog entry gets a `releasedOn` date (`server/src/release-dates.ts`), or none if the species isn't released. A shiny entry also needs its shiny in Bulbapedia's shiny list, and is released from the later of its Pokemon's date and its family's shiny debut. The app hides entries whose date hasn't arrived on the device, so announced releases appear on their date without a new sync, even while Bulbapedia is unreachable.
- If Bulbapedia is unreachable or a page can't be parsed, that dataset keeps its saved data, records the error in `last_error`, and the catalog sync carries on. A warning is logged once saved data is a week old.
- The catalog sync only fails on Bulbapedia's account when the Dynamax or Gigantamax data has never been fetched successfully (e.g. on a fresh database). Species data that has never been fetched (e.g. the species table failing to parse on the first sync after upgrading) doesn't stop the sync: a warning is logged and every species is dated to Pokemon GO's launch, as if released, until a parse succeeds. Likewise, shiny data that has never been fetched doesn't stop the sync: a warning is logged and each shiny is released along with its Pokemon until a parse succeeds. Unreleased-form data that has never been fetched doesn't stop it either: nothing extra is hidden until a parse succeeds. An alternate form on Bulbapedia's "forms yet to be made available" table is hidden unless the species table already dates it, so a stale forms list never keeps a released form hidden.

The app's Settings page has a **Bulbapedia data** card showing each dataset's last successful update, any error from the latest attempt, and a warning once data is a week old (served by `GET /api/availability-status`).

`npm run sync:availability` (in `server/`) refreshes the saved data on its own, without a full catalog sync.

Host copies of `sync-overrides.json` seeded before this change still contain `releasedDynamaxDexNumbers`, `releasedGigantamaxDexNumbers` and `formSplitDynamaxDexNumbers`. They're ignored (the sync logs a warning) and can be deleted from the host file.

Host copies seeded before the `NECROZMA_ULTRA` entry was added to `regionFormNameOverrides` still label plain Necrozma "Necrozma (Ultra Necrozma)". To fix an existing NAS, copy that entry (`dexNr` 800) from the repo's `server/src/sync-overrides.json` into the host file's `regionFormNameOverrides` array, then run `docker compose exec server npm run sync` (or wait for the next scheduled catalog sync).

Bulbapedia content is licensed [CC BY-NC-SA 2.5](https://creativecommons.org/licenses/by-nc-sa/2.5/).

#### Solver proxy fallback

Cloudflare can block the sync's requests to Bulbapedia with a challenge (`403 Forbidden (blocked by Cloudflare: challenge)` in the logs and Settings). With `SOLVER_PROXY_ENABLED=true`, a blocked request is retried through a challenge-solving proxy that speaks the FlareSolverr `/v1` API, such as [FlareSolverr](https://github.com/FlareSolverr/FlareSolverr) or [Byparr](https://github.com/ThePhaseless/Byparr), which loads the page in a headless browser. Point `SOLVER_PROXY_URL` at whichever you run (e.g. `http://byparr:8191`); it defaults to `http://flaresolverr:8191`. Every request still tries Bulbapedia directly first, so the fallback stops being used by itself once a block lifts. This works around Bulbapedia's bot protection, and requests through it identify as Chrome rather than as this app, so it could get the NAS's IP banned.

The proxy runs as its own stack, which creates the `flarenet` network that `docker-compose.yml` joins. Keep its port off the LAN, since anyone who can reach it can browse the web from the NAS.

- **Turning it on or off:** set `SOLVER_PROXY_ENABLED` to `true` or `false` and redeploy the stack, since the container has to be recreated to pick it up. When off, a blocked request fails as described above and the dataset keeps its saved data. The server stays attached to `flarenet` either way.
- **When a block or solver proxy failure clears:** a failed catalog sync runs again after `SYNC_CATALOG_RETRY_HOURS` (default 2), backing off until it succeeds, so there's no need to restart go-gather. To retry sooner, run `docker compose exec server npm run sync`. It runs apart from the server's scheduler, so avoid starting it while a scheduled sync is still running (check the logs for `scheduled sync starting` without a matching completion). If every retry fails with `solver proxy failed: …`, restart the proxy container, since its headless browser can get stuck.
- **Checking whether it's in use:** a successful fallback looks healthy in Settings. The log line `blocked by Cloudflare, retrying via the solver proxy` shows the block is still there.
- **Removing the solver proxy entirely:** Docker won't remove `flarenet` while the server is attached, so detach go-gather first. Delete the `flarenet` entries from `docker-compose.yml` and redeploy, then delete the proxy stack. To keep the compose file unchanged instead: stop this stack, delete the proxy stack, run `docker network create flarenet`, then redeploy this stack so its containers are recreated on the new network.

### Push notifications

Calendar-event push notifications (FCM) require a Firebase service-account JSON file at `${SECRETS_HOST_DIR:-./nas-secrets}/firebase_service_account_json` — without it, `server/src/fcm.ts` logs a one-time `[fcm] not_configured` warning and skips sending (the rest of the server functions normally). To enable:

1. In the Firebase Console, create/select a project, then **Project Settings → Service Accounts → Generate new private key** to download the service-account JSON.
2. Save it as `${SECRETS_HOST_DIR:-./nas-secrets}/firebase_service_account_json` on the NAS host (no extension — matches the filename the server reads via `/run/secrets`, the same bind-mount pattern as `nas-data`). Override the path with `FIREBASE_SERVICE_ACCOUNT_JSON_FILE` if you'd rather name/place it differently.
3. The iOS app also needs a matching `GoogleService-Info.plist` bootstrapped client-side — see the README's iOS section.

The server checks for due notifications every `NOTIFICATION_CHECK_INTERVAL_MINUTES` (default 2) via a separate in-process loop (`server/src/notification-scheduler-loop.ts`), independent of the four data-feed sync jobs above. Device registration happens from the app's Settings page — no server-side action is needed beyond dropping the service-account file in place.

## 5. Publish over Tailscale

Run on the Synology host (where Tailscale is installed). Either of these works for the iOS app's origin (`:443`):

- **Single mapping to `edge`** — `edge` reverse-proxies `/api`, `/images` and `/ota` to `server`, so one hostname serves both the web app and everything the iOS app needs:

  ```bash
  tailscale serve --bg --https=443 http://127.0.0.1:8080
  ```

- **Separate mappings** — point `:443` at `server` (port 3000) for the iOS app and add a second port for the web app (`edge`, port 8080); Tailscale can serve multiple `https` ports from the same node:

  ```bash
  tailscale serve --bg --https=443 http://127.0.0.1:3000
  tailscale serve --bg --https=8443 http://127.0.0.1:8080
  ```

Use the host ports you actually published (`SERVER_PORT` / `EDGE_PORT`) in place of `3000` / `8080`.

Verify:

```bash
tailscale status
tailscale serve status
```

Use the `:443` tailnet URL from `tailscale serve status` as the iOS backend origin (step 6). With a single `edge` mapping, open that same URL in a browser for the web app; with separate mappings, use the `:8443` URL. Either way, `https://<origin>/ota/ios/<nativeBuildNumber>/manifest.json` must return JSON — if it returns the web app's HTML, OTA live updates are not reaching `server`.

## 6. Point the iOS app at it

Set the `IOS_BACKEND_ORIGIN_PROD` GitHub secret to the tailnet URL from step 5.

**Important**: this alone does **not** trigger a new build. `scripts/ios-testflight-should-deploy.mjs` and `scripts/ios-live-update-should-deploy.mjs` (the CI gates deciding whether to publish a native TestFlight build or an OTA update) both work purely off `git diff` — changing a GitHub secret's value touches no tracked file, so neither gate will fire automatically. To actually bake the new origin into a build, manually trigger `workflow_dispatch` on **iOS TestFlight** in GitHub Actions.

## 7. Health check

```bash
curl http://127.0.0.1:3000/api/search-config
docker compose logs -f server

curl http://127.0.0.1:8080/
docker compose logs -f edge
```

There's no dedicated `/health` route yet — `docker-compose.yml`'s healthcheck and the command above both reuse this existing, cheap route as a stand-in. `edge` has no healthcheck defined in `docker-compose.yml`; a `curl` for `index.html` is the manual equivalent.

## 8. Known limitation: CORS

`server/src/api.ts` registers a hardcoded CORS origin list (`http://localhost:4200`, `capacitor://localhost`) — no env var controls it. This doesn't block the iOS app itself (`CapacitorHttp: { enabled: true }` in `capacitor.config.ts` routes native requests around browser CORS entirely). It also doesn't affect the web app served via `edge`: the browser only ever talks to the `edge` container's own origin, which reverse-proxies `/api`, `/images` and `/ota` to `server` same-origin, so no cross-origin request (and therefore no CORS check) is involved. The limitation only matters if some other browser-based client were ever pointed directly at the `server` origin instead of going through `edge` — that would need a code change here first.

## 9. Backups

No automated backup service exists — back up `${NAS_DATA_ROOT}/server-data` directly (e.g. via Backrest/Restic, or your NAS's own snapshot/backup tooling) as part of your regular NAS backup routine.
