# Changelog

## v0.1.0 - 2026-07-20

- 4afaf3b refactor(preset-queries): implement copy functionality with toast notification for clipboard actions
- cac169b refactor(toasts): update toast position to 'bottom' for consistency across components
- 2815933 refactor(preset-queries): update rule item classes for better styling and organization
- 99b9228 refactor(preset-queries): enhance UI with save button and improve layout for better usability
- 298888c refactor(preset-queries): enhance UI with ion-cards and accordions for better organization
- cbffedf refactor(search-strings): update card titles and configurations for clarity
- 8989f5b refactor(search-strings): restructure into ion-cards with accordions
- d200613 fix(chip-list-input): update close icon to close-circle for better visual consistency
- 72076ee style(chip-list-input): adjust padding for ion-item and chip list
- f7fdf9d style(settings): tighten spacing, add icons to data buttons
- 6936de3 refactor(settings): restructure settings items as ion-cards
- 1f1c0b1 feat(gather): add fab to focus header search
- 902358f feat(gather): add searchbar toolbar to filter pokemon by name
- b83828e fix(side-menu): target end menu for filter panel done button
- 7a76faf feat(gather): show selected pokedex in header, add filter menu done button
- 22d93fe feat(settings): add export and import functionality for user progress and settings
- 1b185d7 style(theme): update primary color variables for improved theme consistency
- 5fd19d4 fix(nav-menu): wrap menu items in ion-menu-toggle for better functionality
- 142cd1a fix(nav-menu): update icon imports and reorder menu items
- 0ab9a28 refactor(ui): split side menu into filters and nav menus
- f8db27c style(gather): adjust margins for gather poke card and add padding to poke group list
- 4f7b0d6 style(gather): tighten card header vertical padding
- df9977d style(gather): move card divider from subtitle to list top border
- 16cabd1 style(gather): use default card subtitle for pokemon header
- 148307b style(gather): color and shrink entry catch icon by state
- da14754 fix(gather): refresh catalog after sync and lazy-render accordion content
- 517b8ac fix: update design
- e1df5b9 feat(theme): override primary color and apply to page header
- 1990c36 feat(gather): float generation counter to header end slot
- 1b9f709 fix(gather): remove padding on page content
- 3b99708 fix(gather): remove padding on accordion group content
- dec828a feat(ios): add angular.json build configs and env-file layering
- dbb34eb fix(ios): enable CapacitorHttp for native networking, add device signing
- 45fa045 fix(server): change API host to 0.0.0.0 for external access
- f603871 feat(ios): add dual dev/prod Xcode targets with signing scaffolding
- 9715af5 feat(storage): add SqliteStorageEngine and ImageFileStore for iOS
- 7b8609a fix(bootstrap): load search config before first render
- 04e0013 feat(gather): rebuild export/import via capacitor plugins
- 86d6849 feat(preset-queries): rebuild preset query builder as routed pages
- dcc16a6 feat(search-strings): rebuild search strings page with clipboard copy
- 66ae9cd feat(menu): rebuild side menu as Ionic filter drawer
- f3cbf47 feat(menu): rebuild side menu as Ionic filter drawer
- 25d7579 feat(gather): rebuild catalog grid on Ionic, fix bootstrap CD gap
- 29ec775 feat(services): port domain services onto StorageEngine
- b8a6947 feat(sync): add outbox-based local-first sync
- 7635214 feat(search-engine): port search query engine with full test coverage
- 6d8fa06 feat(storage): add StorageEngine abstraction with Dexie web engine
- 5b78729 feat(app): scaffold routed page structure for Phase 1
- 1307d4a fix(devx): restore hook perms and repo scope after template sync
- 998aa84 feat(tests): refactor component tests to use TestBed.overrideComponent for template handling
- 498dcab Initial commit

## v0.1.1 - 2026-07-20

- 2eebdc7 refactor(config): update packageDirs comment
- 196554e refactor(devx.config): add packageDirs to configuration for improved project structure
- 8aca780 chore(dependencies): update zone.js and various devDependencies for improved compatibility
- 5ad7ef1 refactor(ncu-config): enhance Angular package detection to include '@angular-devkit/'
- 42a777b refactor(ncu-config): enhance Angular package filtering and update dependencies

## v0.1.2 - 2026-07-20

- 77ee494 chore: update dependencies for fastify and related packages
- 93daa3f refactor(package.json): remove unused deps:check:workspaces script

## v0.1.3 - 2026-07-20

- b11beaf chore: add CodeQL configuration to exclude false positives for missing rate limiting
- 4cd6772 chore(devx): drop manual workspace ncu workaround, use devx v5 native support
- 8ba16ef chore: update @thetigeregg packages to latest versions
- 4a88951 chore(nvm): update Node.js version to 24.15.0
- 56271fb ci(ios): add Fastlane + TestFlight CI scaffolding for phase 8

## v0.1.4 - 2026-07-20

- 8cfadbe chore: add step to select specific Xcode version in TestFlight workflow

## v0.2.0 - 2026-07-20

- 83dd25c ci: add codecov, docker build/dependabot coverage, iOS build validation
- 964360a feat(ios): add OTA live-update mechanism and CI pipeline
- 658b5f4 ci(ios): add Fastlane + TestFlight CI pipeline for phase 8

## v0.3.0 - 2026-07-20

- 738ee08 chore: update @typescript-eslint packages to version 8.65.0
- 845660c chore(ci): bump actions/setup-node from 6 to 7
- 227e2c4 feat(images): cache sprites for offline use and add long-lived HTTP cache header

## v0.3.1 - 2026-07-20

- 45f234a chore(docker): bump node from 24.14.0-slim to 24.18.0-slim in /server

## v0.3.2 - 2026-07-21

- 77d2893 docs: refine NAS deployment instructions for clarity and consistency
- 7013d22 docs: add README, NAS deployment guide, and docker-compose for go-gather

## v0.3.3 - 2026-07-21

- 464337b fix: ensure LiveUpdateService does not block app bootstrap during OTA checks

## v0.3.4 - 2026-07-21

- 3864aec fix: add production environment to validate iOS signing key and publish server image jobs

## v0.3.5 - 2026-07-21

- f1aa387 test(settings): add temporary OTA live-update end-to-end test marker
- b891a54 fix: update migration checklist to confirm full unit test coverage for search-engine
- 87f30ce fix: confirm TestFlight build installs correctly on real device and address related bugs

## v0.3.6 - 2026-07-21

- 78abcbc test(settings): remove OTA live-update test marker

## v0.4.0 - 2026-07-21

- db986c0 feat(ios): give App DEV and App PROD distinct home-screen icons
- c5fd093 fix: update migration checklist and confirm end-to-end OTA live-update functionality on real device

## v0.5.0 - 2026-07-21

- e7ee1f8 feat(gather): refactor generation header row styles and sizing constants
- 078d2fa feat(gather): move total counter into content toolbar, dedupe sticky generation bar
- f54a1fc feat(gather): add total counter toolbar with dynamic header text
- a724e37 feat(gather): implement species cards with virtual scrolling and precomputed sizes
- 73448c1 fix(package): update angular dependencies in update script to include @angular/cdk
- d84ffcd perf(gather): replace accordion expand-gating with CDK virtual scroll

## v0.6.0 - 2026-07-22

- e2a05a2 feat(calendar): update first day of week to Monday and adjust day headers accordingly
- 2b01161 feat(pokemon-sprite): optimize getPokemonId function with a cached index for improved performance
- f65174c feat(sync): implement SyncService to handle calendar events and season data synchronization
- 79e5816 feat(pokemon-stats): implement syncing of Pokémon stats from external source and create API endpoint
- e20f82a fix(tabs): update tab label from 'Calendar' to 'Events' for consistency
- 88f86c1 feat(timeline): enhance hasExpandedRaidSections logic for improved raid schedule display
- 006dc36 feat(timeline): replace view link with ion-button in card footer and adjust layout
- e7eab5b feat(timeline): conditionally display Pokémon row based on activity state and adjust styling
- 05261ac feat(timeline): implement stacked content layout for event display based on conditions
- cd6b59e style(timeline): update border and color mixing for improved visual consistency
- e3772ec feat(calendar): add Pokemon sprites and raid schedule to timeline
- 23c64f2 style(timeline): add ion-badge contrast styles for success state
- 0271fdc feat(timeline): enhance status display with badges and improved styling
- 140bbdd style(timeline): adjust header border styles for ion-accordion and update category badge background
- cef2a96 style(timeline): refine styles for timeline event and category sections
- fdcb828 style(timeline): use ion-accordion, tighten spacing, full-card tap
- 577f5ea feat(calendar): update migration checklist and add full parity verification documentation
- 9c22170 feat(calendar): register calendar tab with view toggle
- be9d6e3 feat(calendar): add event-detail modal, wire tap-to-open from grid
- 5db7990 feat(calendar): build timeline view components
- 7192f09 feat(calendar): build month-grid calendar view components
- 932751b feat(calendar): implement CalendarFilterService and CalendarFilterMenu for managing event filters
- 7790669 feat(calendar): implement CalendarEventsService for managing calendar events
- 751f5d6 feat(calendar): port calendar domain model types from pogo-cal and update shared exports
- f5b608a feat(calendar): add calendar migration checklist and domain models for event types

## v0.7.0 - 2026-07-23

- 0b46992 feat(firebase): update marketing version to 0.5.0
- c209e8a feat(docs): update NAS deployment
- 7bc7205 feat(docs): update NAS deployment documentation for calendar-event push notifications
- 9ab5d6b feat(notifications): add FCM push notifications for calendar events
- 548190e feat(timeline): show season daily bonuses as individual timeline rows
- 4dc9f22 fix(styles): correct margin-bottom value in season-section style feat(calendar): enhance onWillOpen method to refresh hidden events feat(calendar): update hiddenEvents logic to use formatted event names
- fe79dd1 fix(styles): adjust margin-bottom for extra-block, season-section
- e397081 fix(styles): update background color mixing and default color
- 1b8f7d3 feat(calendar): replace IonSelect with IonSegment for view selection and remove unused styles
- abd49f7 feat(styles): enhance season section styling with padding, border-radius, and background color
- 80f02e9 feat(styles): enhance layout of season sections with improved margins and flex properties
- 14d5e65 feat(event-detail): enhance event detail layout with spotlight bonus icons and improved styling
- 71bcb48 fix(styles): adjust border-radius for single-day event bars and clean up styles
- 957b2fe fix(styles): remove absolute positioning from host in multi-day event bar
- 1c222cb fix(toast): update toast message from "Hidden" to "Hid" for consistency
- eba2305 feat(styles): enhance layout of extra block and footer buttons with margin and gap adjustments
- f35490e feat: update .gitignore to exclude server-side user-data backups and add .gitkeep
- 173dbc6 feat: implement custom excluded search terms for each pokedex type
- 18ebc0f feat(gather): match +<name> family search by prefix
- 23c9d52 feat(server): write user-data backups on startup and after N catch changes
- 130053e feat(server): sync data feeds automatically on startup and interval
- bfc621b feat(calendar): add per-event hide button to detail modal and timeline
- 8970c23 feat(gather): support +<name> family search in searchbar

## v0.8.0 - 2026-07-23

- 00cd043 feat(docker): update secrets volume configuration to use bind mount

## v0.9.0 - 2026-07-23

- 027f12e feat(firebase): update environment variable references for production Firebase plist

## v0.9.1 - 2026-07-23

- ed06b3a fix(deps): add firebase package required by capacitor messaging
- ae0fcfd build(server): bump better-sqlite3 to ^13.0.1
- 8d66ccb chore(dependencies): update @ionic/angular, lint-staged, prettier, and firebase-admin versions

## v0.9.2 - 2026-07-23

- 5c07a85 fix(docker): remove unnecessary rebuild step for better-sqlite3 in Dockerfile

## v0.10.0 - 2026-07-23

- 7a07b87 feat(fastlane): add bootstrap function for Firebase plist in Fastfile

## v0.11.0 - 2026-07-23

- dc0f4cc feat(calendar): add per-weekday daily-bonus toggle and notifications
- 228bdc0 feat(calendar): add separate toggle for season daily bonuses
- 519e07f fix(environment): update comments to clarify production backend configuration

## v0.12.0 - 2026-07-23

- d0b3a98 feat(user-data): backfill missing fields in loadSettings for pre-upgrade settings

## v0.12.1 - 2026-07-23

- 7158d10 fix(timeline-category): add bottom border to hidden indicator for better visibility

## v0.13.0 - 2026-07-29

- 836f37d Merge pull request #24 from thetigeregg/feat/fix
- 00763a2 fix(pokemon-image): handle loadPokemonData errors to prevent unhandled rejection
- d2d1c71 test(live-update): add check for downloadBundle failure due to checksum mismatch
- a649576 feat(live-update): add error handling for already downloaded bundles

## v0.13.1 - 2026-08-11

- ea059cc Merge pull request #36 from thetigeregg/feat/fix
- 4455bd0 chore: update permissions in release-publish.yml and add GitHub App token step
- b7406ba Merge pull request #34 from thetigeregg/dependabot/docker/server/node-24.19.0-slim
- 563bdab chore(docker): bump node from 24.18.0-slim to 24.19.0-slim in /server
- ea3819b Merge pull request #35 from thetigeregg/feat/bump
- 11fec7d chore: update Ruby version and dependencies in Gemfile.lock
- a27351b chore: update dependencies in package.json and server/package.json

## v0.13.2 - 2026-08-18

- e8d2b34 Merge pull request #42 from thetigeregg/feat/fix
- 66b791c chore: update TypeScript version to 7.0.2 in package.json and package-lock.json
- 6fc95cf chore: update dependencies to latest versions in package.json and package-lock.json

## v0.13.3 - 2026-08-18

- a8838b6 fix(worktree): resolve bootstrap context from worktreePath, not process.cwd() (#43)

## v0.13.4 - 2026-08-18

- 100986a fix(ncu-config): resolve angular updates within pinned major (#44)

## v0.13.5 - 2026-08-18

- 5d08311 fix(dependencies): bump capacitor-live-update, dev-cli, and vitest (#45)

## v0.13.6 - 2026-08-31

- 7da9140 build(deps): bump Angular, Firebase, Capacitor, and server dependencies (#52)

## v0.14.0 - 2026-08-31

- 429fe25 feat(tabs): remember last active tab across app launches (#53)

## v0.14.1 - 2026-09-06

- 90d19bf fix(server): make backup writer throw so clear-progress can abort (#54)

## v0.15.0 - 2026-09-06

- 8fde9b6 feat(edge): serve Angular web build via Caddy edge container (#55)

## v0.15.1 - 2026-09-11

- d132646 build(deps): bump Angular, Ionic, and Capacitor dependencies (#61)

## v0.15.2 - 2026-09-11

- 9b24a4d fix(deps): treat @ionic/angular-toolkit as its own ncu target (#62)

## v0.15.3 - 2026-09-11

- 4401cb5 fix(gather): keep scroll position on catch/uncatch re-filter (#63)

## v0.15.4 - 2026-09-11

- 7b3922a Merge branch 'main' into feat/jumper
- b019724 fix(gather): clear stale sticky bar when re-filter empties list
- 24d9308 fix(gather): keep scroll position on catch/uncatch re-filter
- 2b007b5 fix(gather): stop scroll reset when toggling caught state

## v0.15.5 - 2026-09-13

- 50d4480 fix(deploy): mount sync-overrides.json read-only from NAS host (#64)

## v0.15.6 - 2026-09-15

- 39995f3 fix(sync): backfill Cramorant base sprite and fix calendar time-row wrapping (#71)

## v0.15.7 - 2026-09-29

- d1893db chore(deps): bump npm, gem, and node image dependencies (#73)

## v0.16.0 - 2026-10-14

- 439687e feat(settings): list exclusions in accordion and resolve dex names (#79)

## v0.17.0 - 2026-10-14

- 5878561 feat(sync): source released Dynamax/Gigantamax from Bulbapedia (#82)

## v0.18.0 - 2026-10-14

- 0fdccb6 feat(sync): date catalog entries from Bulbapedia releases (#83)

## v0.18.1 - 2026-10-14

- 0692979 build(deps): bump Angular, Capacitor, Fastify, and tooling (#84)

## v0.18.2 - 2026-10-14

- 2876d40 build(deps): add missing TS7 platform binaries to lockfile (#86)

## v0.19.0 - 2026-10-14

- 5e05b77 feat(sync): date Mega and Primal entries from Bulbapedia (#85)

## v0.20.0 - 2026-10-14

- 08ccdfa feat(sync): hide unreleased shinies using Bulbapedia's shiny list (#87)

## v0.21.0 - 2026-10-14

- 751ae39 feat(sync): hide alternate forms Bulbapedia lists as unreleased (#88)

## v0.22.0 - 2026-10-14

- 62a63cb feat(settings): show Bulbapedia data status and attribution (#89)

## v0.22.1 - 2026-10-14

- 8d7d0de fix(sync): date shiny Max/Mega forms by notes, retire dex exclusions (#90)

## v0.23.0 - 2026-10-15

- 293f416 feat(app): show popup when Pokemon availability changes (#91)

## v0.24.0 - 2026-10-26

- 480c58e feat(sync): flag Cloudflare blocks in Bulbapedia fetch errors (#100)

## v0.24.1 - 2026-10-26

- 01fd163 chore: update dependencies in package.json and server/package.json (#103)

## v0.24.2 - 2026-10-26

- c0a4c06 chore(docker): bump node from 24.21.0-slim to 24.22.1-slim in /server (#99)

## v0.25.0 - 2026-10-26

- b4cae4b feat(app): add availability history page (#104)

## v0.26.0 - 2026-10-26

- 63bc470 feat(notifications): focus tapped event in timeline (#105)

## v0.26.1 - 2026-10-26

- d15b634 fix(server): skip undated events in calendar sync (#106)

## v0.27.0 - 2026-10-29

- 9e24573 feat(sync): push alerts for failing syncs; parse {{MS|…}} sprites (#107)

## v0.28.0 - 2026-11-02

- dbcefe8 feat(sync): fall back to FlareSolverr on Cloudflare blocks (#114)

## v0.28.1 - 2026-11-02

- f7014b0 fix(sync): hide Minior's unreleased Cores (#115)

## v0.28.2 - 2026-11-02

- 7a88a77 fix(sync): read look-alike shiny codes as species codes (#116)

## v0.29.0 - 2026-11-06

- ab541b3 feat(preset-queries): support ranges for buddy, mega, stat ratings (#117)

## v0.29.1 - 2026-11-06

- 0fa764a fix(sync): date Bulbapedia releases that only have MSP/HOME sprites (#118)

## v0.29.2 - 2026-11-06

- 1daea25 fix(ci): carry OTA artifacts forward on server-only releases (#119)

## v0.29.3 - 2026-11-06

- 1daea25 fix(ci): carry OTA artifacts forward on server-only releases (#119)

## v0.29.4 - 2026-11-06

- 37a09ce build(deps): upgrade to Angular 22, Ionic 9, and TypeScript 6.0 (#120)

## v0.29.5 - 2026-11-06

- 217bd37 build(deps): bump vitest 5, jsdom 31, capacitor 8.6; hold firebase 12 (#121)

## v0.30.0 - 2026-11-07

- eb61e7c feat(server): auto-clear hidden events once they end (#122)

## v0.31.0 - 2026-11-13

- f18503a feat(ui): wrap full event title on expanded timeline card (#126)
- b754c38 chore(devx): bump dev-cli and add ship steps to PR commands (#125)
- 4a2b03c Add Claude Code GitHub Workflow (#124)

## v0.31.1 - 2026-11-13

- 2ef1ce4 fix(edge): proxy /ota/* to server for iOS live updates (#128)

## v0.31.2 - 2026-11-13

- 5c1da2a fix(ota): bypass native HTTP cache for manifest checks (#129)

## v0.32.0 - 2026-11-16

- 0900416 feat(notifications): add daily reminders for multi-day events (#137)

## v0.32.1 - 2026-11-24

- 738aa5a ci(ios): build TestFlight uploads with Xcode 27.2 (#138)

## v0.32.2 - 2026-11-24

- 3b23b5a chore(deps): bump Angular 22.3, Capacitor 8.6.2, tooling, Node 24.22.3 (#139)

## v0.32.3 - 2026-11-24

- 0ef59b1 chore(deps): bump addressable from 2.9.0 to 2.9.1 in /ios (#127)

## v0.32.4 - 2026-11-24

- 2f6d4ff chore(deps): bump fastlane from 2.240.1 to 2.242.0 in /ios (#140)

## v0.32.5 - 2026-12-03

- 4b51be4 fix(server): read announced MSP/HOME sprites in shiny list rows (#147)

## v0.32.6 - 2026-12-04

- 1e4452d fix(sync): retry Bulbapedia 502/503/504 before failing (#151)

## v0.32.7 - 2026-12-09

- 268981d build(ios): upgrade to Capacitor 9 (#155)

## v0.32.8 - 2026-12-09

- 648613a fix(ios): stop tracking the Capacitor SPM symlink (#156)

## v0.32.9 - 2026-12-10

- 8135817 fix(sync): rerun catalog sync early after a failed run (#157)

## v0.32.10 - 2026-12-11

- 392ed12 refactor(sync): rename FlareSolverr config to generic solver proxy (#159)

## v0.32.11 - 2026-12-15

- 49962b5 chore(deps): bump Angular, Capacitor, Ionic, tooling and Node 24.24 (#166)

## v0.32.12 - 2026-12-15

- 1cb0f35 chore(deps): bump Capacitor plugins to v9 and firebase to 13 (#167)

## v0.32.13 - 2026-12-17

- bfaf8b2 fix(ci): skip edge rebuild on release version bumps (#168)

## v0.32.14 - 2026-12-17

- 03d4f27 perf(docker): drop unused web build from server image (#169)

## v0.32.15 - 2026-12-17

- d9a5878 perf(docker): keep npm ci cached across release bumps (#170)

## v0.32.16 - 2026-12-18

- 671aaaf fix(server): read MS/HOME sprites in Bulbapedia release rows (#172)

## v0.32.17 - 2026-12-21

- 15030c6 chore(deps): bump Angular 22.3.4, fastify, firebase-admin, fastlane (#179)

## v0.33.0 - 2026-12-21

- 12a32db feat(ios): lock iPhone to portrait orientation (#180)
