import type { FastifyBaseLogger } from 'fastify';
import { availabilityStatus } from './availability-store.js';
import { db } from './db.js';
import { hasConfiguredFcm, sendFcmMulticast } from './fcm.js';
import { main as syncCatalog } from './sync.js';
import { main as syncCalendarEvents } from './sync-calendar-events.js';
import { main as syncSeason } from './sync-season.js';
import { main as syncPokemonStats } from './sync-pokemon-stats.js';
import { availabilityHealth, updateSyncHealth, type HealthCheck } from './sync-health.js';

const HOUR_MS = 60 * 60 * 1000;

function readPositiveIntegerEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (typeof raw !== 'string' || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export interface ScheduledJob {
  name: string;
  run: () => Promise<void>;
  intervalHours: number;
  /** When set, a run that fails or leaves one of its sources unhealthy is
   * followed by another run this many hours later, instead of waiting out
   * the full interval — upstream blocks and outages (e.g. Bulbapedia's
   * Cloudflare challenge) usually lift within hours. The wait doubles after
   * each unhealthy follow-up (2h, 4h, 8h, …) so a lasting failure such as a
   * page layout change settles back to the regular interval, and a
   * follow-up is skipped when it would land within one wait of the next
   * scheduled run. A healthy run resets the wait. */
  retryAfterHours?: number;
  /** Health of the sources the job updates beyond itself — checked after
   * every run, even a failed one, since some may have updated first. */
  checkHealth?: () => HealthCheck[];
}

/**
 * Events/season rotate roughly weekly in-game, so a shorter default interval
 * keeps them fresh; the catalog and pokemon-stats reference data only change
 * alongside real game content updates, so a daily default is plenty.
 *
 * Order matters for the startup pass (see startScheduledSync): catalog is by
 * far the heaviest job (fetches the full pokedex, then downloads thousands
 * of sprites on a cold cache), so it runs last — otherwise it'd block the
 * three lightweight JSON-only feeds (including calendar-events, the one
 * that actually motivated this feature) for minutes on a fresh deploy.
 */
function buildJobs(): ScheduledJob[] {
  return [
    {
      name: 'calendar-events',
      run: syncCalendarEvents,
      intervalHours: readPositiveIntegerEnv('SYNC_CALENDAR_EVENTS_INTERVAL_HOURS', 6),
    },
    {
      name: 'season',
      run: syncSeason,
      intervalHours: readPositiveIntegerEnv('SYNC_SEASON_INTERVAL_HOURS', 6),
    },
    {
      name: 'pokemon-stats',
      run: syncPokemonStats,
      intervalHours: readPositiveIntegerEnv('SYNC_POKEMON_STATS_INTERVAL_HOURS', 24),
    },
    {
      name: 'catalog',
      run: syncCatalog,
      intervalHours: readPositiveIntegerEnv('SYNC_CATALOG_INTERVAL_HOURS', 24),
      retryAfterHours: readPositiveIntegerEnv('SYNC_CATALOG_RETRY_HOURS', 2),
      // The catalog sync records Bulbapedia failures per dataset and carries
      // on with the saved data, so they never fail the job itself.
      checkHealth: () => availabilityStatus(db).map(availabilityHealth),
    },
  ];
}

/**
 * Runs one job, then records its health and that of the sources it updates
 * (see sync-health.ts). A run that succeeded while one of those sources
 * failed logs at `warn`, so it can't pass for a clean run. Resolves to
 * whether the job and every source it checks came back `ok`.
 */
export async function runJob(job: ScheduledJob, logger: FastifyBaseLogger): Promise<boolean> {
  const startedAt = Date.now();
  logger.info({ job: job.name }, 'scheduled sync starting');
  const source = `job:${job.name}`;
  let jobHealth: HealthCheck = { source, state: 'ok' };
  try {
    await job.run();
  } catch (err: unknown) {
    logger.error(
      { job: job.name, durationMs: Date.now() - startedAt, err },
      'scheduled sync failed'
    );
    jobHealth = {
      source,
      state: 'failing',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
  const durationMs = Date.now() - startedAt;

  // Checked apart from saving, so a failing check can't keep the job's own
  // health from being saved and alerted.
  let checks: HealthCheck[] = [];
  let checkFailed = false;
  try {
    checks = job.checkHealth?.() ?? [];
  } catch (err: unknown) {
    checkFailed = true;
    logger.error({ job: job.name, err }, 'sync health check failed');
  }
  let unhealthy: HealthCheck[] = [];
  try {
    unhealthy = await updateSyncHealth(db, [jobHealth, ...checks], {
      logger,
      send: sendFcmMulticast,
      isFcmConfigured: hasConfiguredFcm,
    });
  } catch (err: unknown) {
    logger.error({ job: job.name, err }, 'sync health update failed');
  }

  if (jobHealth.state !== 'ok') {
    return false;
  }
  if (unhealthy.length > 0) {
    logger.warn(
      { job: job.name, durationMs, unhealthy: unhealthy.map((check) => check.source) },
      'scheduled sync completed with failures'
    );
  } else {
    logger.info({ job: job.name, durationMs }, 'scheduled sync completed');
  }
  // Judged from the checks themselves, so a failed health update can't
  // hide an unhealthy source from the follow-up run — and a check that
  // couldn't run can't pass for a healthy one.
  return !checkFailed && checks.every((check) => check.state === 'ok');
}

/**
 * Runs all data-feed syncs once at startup (so a fresh deploy — empty
 * SQLite file, no NAS data volume yet — is immediately usable instead of
 * showing empty calendar/catalog data until someone remembers to run the
 * manual `npm run sync*` scripts), then keeps re-running each on its own
 * interval, plus an early follow-up after an unhealthy catalog run (see
 * `ScheduledJob.retryAfterHours`). One feed failing (rate limit, upstream outage) never blocks the
 * others or crashes the server — see runJob's catch.
 */
export function startScheduledSync(logger: FastifyBaseLogger): () => void {
  const jobs = buildJobs();
  const schedulers = jobs.map((job) => new JobScheduler(job, logger));

  // Sequential at startup — avoids hammering multiple external hosts at once
  // the moment the container comes up. Fired without awaiting here so it
  // never delays app.listen().
  void (async () => {
    for (const scheduler of schedulers) {
      await scheduler.run();
    }
  })();

  for (const scheduler of schedulers) {
    scheduler.start();
  }

  return function stopScheduledSync(): void {
    for (const scheduler of schedulers) {
      scheduler.stop();
    }
  };
}

/**
 * One job's recurring runs, plus the follow-up run after an unhealthy one
 * (see `ScheduledJob.retryAfterHours`). Scheduled runs always start on time,
 * as plain `setInterval` runs did, so a run that never settles can't block
 * later ones; only a follow-up is skipped while another run is still going.
 */
export class JobScheduler {
  private interval: ReturnType<typeof setInterval> | undefined;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private nextScheduledAt = Number.POSITIVE_INFINITY;
  private activeRuns = 0;
  private consecutiveRetries = 0;
  private stopped = false;

  constructor(
    private readonly job: ScheduledJob,
    private readonly logger: FastifyBaseLogger
  ) {}

  start(): void {
    const intervalMs = this.job.intervalHours * HOUR_MS;
    this.nextScheduledAt = Date.now() + intervalMs;
    this.interval = setInterval(() => {
      this.nextScheduledAt = Date.now() + intervalMs;
      void this.run();
    }, intervalMs);
  }

  stop(): void {
    this.stopped = true;
    clearInterval(this.interval);
    clearTimeout(this.retry);
  }

  /** Runs the job now, replacing any pending follow-up. */
  async run(): Promise<void> {
    clearTimeout(this.retry);
    this.retry = undefined;
    await this.execute(false);
  }

  private async execute(isRetry: boolean): Promise<void> {
    this.activeRuns++;
    let healthy: boolean;
    try {
      healthy = await runJob(this.job, this.logger);
    } finally {
      this.activeRuns--;
    }
    if (healthy) {
      this.consecutiveRetries = 0;
      return;
    }
    // A scheduled run that fails starts the backoff over; an unhealthy
    // follow-up carries it on.
    this.consecutiveRetries = isRetry ? this.consecutiveRetries + 1 : 0;
    this.scheduleRetry();
  }

  private scheduleRetry(): void {
    // A newer run already scheduled one, or will once it finishes.
    if (this.stopped || this.job.retryAfterHours === undefined || this.retry !== undefined) {
      return;
    }
    const delayMs = this.job.retryAfterHours * HOUR_MS * 2 ** this.consecutiveRetries;
    if (Date.now() + 2 * delayMs > this.nextScheduledAt) {
      return;
    }
    this.logger.info(
      { job: this.job.name, retryInHours: delayMs / HOUR_MS },
      'scheduled sync unhealthy, running again early'
    );
    this.retry = setTimeout(() => {
      this.retry = undefined;
      if (this.activeRuns > 0) {
        this.logger.warn({ job: this.job.name }, 'follow-up sync skipped, a run is still going');
        return;
      }
      void this.execute(true);
    }, delayMs);
  }
}
