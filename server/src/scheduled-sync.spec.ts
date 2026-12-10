import type { FastifyBaseLogger } from 'fastify';
import { AVAILABILITY_SOURCES_SCHEMA } from './availability-store';
import { db } from './db';
import { sendFcmMulticast } from './fcm';
import { JobScheduler, runJob, startScheduledSync, type ScheduledJob } from './scheduled-sync';
import { SYNC_HEALTH_SCHEMA } from './sync-health';

vi.mock('./db', async () => {
  const { default: Database } = await import('better-sqlite3');
  return { db: new Database(':memory:') };
});
vi.mock('./fcm', () => ({
  hasConfiguredFcm: () => true,
  sendFcmMulticast: vi.fn(() =>
    Promise.resolve({ successCount: 1, failureCount: 0, invalidTokens: [] })
  ),
}));
vi.mock('./sync', () => ({ main: vi.fn() }));
vi.mock('./sync-calendar-events', () => ({ main: vi.fn() }));
vi.mock('./sync-season', () => ({ main: vi.fn() }));
vi.mock('./sync-pokemon-stats', () => ({ main: vi.fn() }));

const send = vi.mocked(sendFcmMulticast);
let logger: {
  info: ReturnType<typeof vi.fn>;
  warn: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};

function job(overrides: Partial<ScheduledJob> = {}): ScheduledJob {
  return { name: 'catalog', run: () => Promise.resolve(), intervalHours: 24, ...overrides };
}

function run(scheduledJob: ScheduledJob): Promise<boolean> {
  return runJob(scheduledJob, logger as unknown as FastifyBaseLogger);
}

function logMessages(level: 'info' | 'warn' | 'error'): string[] {
  return logger[level].mock.calls.map((call: unknown[]) => call[1] as string);
}

beforeAll(() => {
  db.exec(AVAILABILITY_SOURCES_SCHEMA);
  db.exec(SYNC_HEALTH_SCHEMA);
  db.exec(`
    CREATE TABLE fcm_tokens (
      token TEXT PRIMARY KEY, platform TEXT NOT NULL, is_active INTEGER NOT NULL DEFAULT 1,
      timezone TEXT, app_version TEXT, user_agent TEXT,
      last_seen_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    INSERT INTO fcm_tokens (token, platform, last_seen_at, created_at, updated_at)
    VALUES ('device-a', 'android', 'x', 'x', 'x');
  `);
});

beforeEach(() => {
  db.exec('DELETE FROM sync_health');
  send.mockClear();
  logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
});

describe('runJob', () => {
  it('logs a clean run as completed at info', async () => {
    await run(job({ checkHealth: () => [{ source: 'availability:species', state: 'ok' }] }));

    expect(logMessages('info')).toEqual(['scheduled sync starting', 'scheduled sync completed']);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('logs a run with an unhealthy source at warn and alerts', async () => {
    await run(
      job({
        checkHealth: () => [{ source: 'availability:species', state: 'failing', detail: 'boom' }],
      })
    );

    expect(logMessages('info')).toEqual(['scheduled sync starting']);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ job: 'catalog', unhealthy: ['availability:species'] }),
      'scheduled sync completed with failures'
    );
    expect(send).toHaveBeenCalledWith(
      ['device-a'],
      expect.objectContaining({ title: 'Sync failing: Released Pokémon data', body: 'boom' })
    );
  });

  it('records a failed job, alerts, and still checks the sources it updates', async () => {
    const checkHealth = vi.fn(() => [{ source: 'availability:species', state: 'ok' as const }]);

    await run(
      job({
        name: 'calendar-events',
        run: () => Promise.reject(new Error('ScrapedDuck 503')),
        checkHealth,
      })
    );

    expect(logMessages('error')).toEqual(['scheduled sync failed']);
    expect(logMessages('info')).toEqual(['scheduled sync starting']);
    expect(checkHealth).toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(
      ['device-a'],
      expect.objectContaining({
        title: 'Sync failing: Calendar events sync',
        body: 'ScrapedDuck 503',
      })
    );
    expect(
      db.prepare('SELECT state FROM sync_health WHERE source = ?').get('job:calendar-events')
    ).toEqual({
      state: 'failing',
    });
  });

  it('still records and alerts a failed job when its health check throws', async () => {
    await run(
      job({
        name: 'calendar-events',
        run: () => Promise.reject(new Error('ScrapedDuck 503')),
        checkHealth: () => {
          throw new Error('database locked');
        },
      })
    );

    expect(logMessages('error')).toEqual(['scheduled sync failed', 'sync health check failed']);
    expect(send).toHaveBeenCalledWith(
      ['device-a'],
      expect.objectContaining({ title: 'Sync failing: Calendar events sync' })
    );
    expect(
      db.prepare('SELECT state FROM sync_health WHERE source = ?').get('job:calendar-events')
    ).toEqual({ state: 'failing' });
  });

  it('logs a health check error without letting it escape', async () => {
    await run(
      job({
        checkHealth: () => {
          throw new Error('database locked');
        },
      })
    );

    expect(logMessages('error')).toEqual(['sync health check failed']);
    expect(logMessages('info')).toEqual(['scheduled sync starting', 'scheduled sync completed']);
  });

  it('resolves to whether the job and its sources are healthy', async () => {
    await expect(
      run(job({ checkHealth: () => [{ source: 'availability:species', state: 'ok' }] }))
    ).resolves.toBe(true);
    await expect(
      run(job({ checkHealth: () => [{ source: 'availability:species', state: 'stale' }] }))
    ).resolves.toBe(false);
    await expect(run(job({ run: () => Promise.reject(new Error('503')) }))).resolves.toBe(false);
  });

  it('counts a health check that throws as unhealthy', async () => {
    await expect(
      run(
        job({
          checkHealth: () => {
            throw new Error('database locked');
          },
        })
      )
    ).resolves.toBe(false);
  });

  it('reports an unhealthy source even when the health update fails', async () => {
    db.exec('DROP TABLE sync_health');
    try {
      await expect(
        run(job({ checkHealth: () => [{ source: 'availability:species', state: 'failing' }] }))
      ).resolves.toBe(false);
    } finally {
      db.exec(SYNC_HEALTH_SCHEMA);
    }
  });

  it('logs a health update error without letting it escape', async () => {
    db.exec('DROP TABLE sync_health');
    try {
      await run(job({ checkHealth: () => [{ source: 'availability:species', state: 'failing' }] }));
    } finally {
      db.exec(SYNC_HEALTH_SCHEMA);
    }

    expect(logMessages('error')).toEqual(['sync health update failed']);
    expect(logMessages('info')).toEqual(['scheduled sync starting', 'scheduled sync completed']);
  });
});

describe('JobScheduler', () => {
  const HOUR_MS = 60 * 60 * 1000;
  let scheduler: JobScheduler | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    scheduler?.stop();
    scheduler = undefined;
    vi.useRealTimers();
  });

  /** A job whose runs come back healthy or not in the order given, then
   * healthy. */
  function jobWithResults(results: boolean[], overrides: Partial<ScheduledJob> = {}) {
    const runSpy = vi.fn(() => Promise.resolve());
    let call = 0;
    const scheduledJob = job({
      run: runSpy,
      retryAfterHours: 2,
      checkHealth: () => [
        { source: 'availability:species', state: (results[call++] ?? true) ? 'ok' : 'failing' },
      ],
      ...overrides,
    });
    scheduler = new JobScheduler(scheduledJob, logger as unknown as FastifyBaseLogger);
    return { scheduler, runSpy };
  }

  it('runs again after retryAfterHours until a run comes back healthy', async () => {
    const { scheduler, runSpy } = jobWithResults([false, false, true]);
    scheduler.start();
    await scheduler.run();
    expect(runSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2 * HOUR_MS - 1);
    expect(runSpy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(runSpy).toHaveBeenCalledTimes(2);
    // The wait doubles after an unhealthy follow-up.
    await vi.advanceTimersByTimeAsync(4 * HOUR_MS - 1);
    expect(runSpy).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(runSpy).toHaveBeenCalledTimes(3);

    // Healthy now: nothing until the regular interval.
    await vi.advanceTimersByTimeAsync(24 * HOUR_MS - 6 * HOUR_MS - 1);
    expect(runSpy).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(runSpy).toHaveBeenCalledTimes(4);
    expect(logMessages('info')).toContain('scheduled sync unhealthy, running again early');
  });

  it('backs off a lasting failure, then starts over after the scheduled run', async () => {
    const { scheduler, runSpy } = jobWithResults(Array<boolean>(10).fill(false));
    const runHours: number[] = [];
    runSpy.mockImplementation(() => {
      runHours.push(Date.now() / HOUR_MS);
      return Promise.resolve();
    });
    const startHour = Date.now() / HOUR_MS;
    scheduler.start();
    await scheduler.run();

    await vi.advanceTimersByTimeAsync(26 * HOUR_MS);
    // 2h, 4h, 8h; a 16h wait would land within 16h of the 24h run, so it's
    // skipped; the scheduled run's failure starts over at 2h.
    expect(runHours.map((hour) => hour - startHour)).toEqual([0, 2, 6, 14, 24, 26]);
  });

  it('runs again after a failed job, not only after an unhealthy source', async () => {
    const runSpy = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('pokemon-go-api 503'))
      .mockResolvedValue(undefined);
    scheduler = new JobScheduler(
      job({ run: runSpy, retryAfterHours: 2 }),
      logger as unknown as FastifyBaseLogger
    );
    scheduler.start();
    await scheduler.run();

    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(runSpy).toHaveBeenCalledTimes(2);
  });

  it('skips the follow-up when the next scheduled run is due sooner', async () => {
    const { scheduler, runSpy } = jobWithResults([false], { intervalHours: 3 });
    scheduler.start();
    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    await scheduler.run();

    await vi.advanceTimersByTimeAsync(1 * HOUR_MS);
    // Only the interval run, not a follow-up on top of it.
    expect(runSpy).toHaveBeenCalledTimes(2);
    expect(logMessages('info')).not.toContain('scheduled sync unhealthy, running again early');
  });

  it('replaces a pending follow-up with a run started in the meantime', async () => {
    const { scheduler, runSpy } = jobWithResults([false]);
    scheduler.start();
    await scheduler.run();
    // A manual run in the meantime that comes back healthy.
    await vi.advanceTimersByTimeAsync(1 * HOUR_MS);
    await scheduler.run();
    expect(runSpy).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1 * HOUR_MS);
    expect(runSpy).toHaveBeenCalledTimes(2);
  });

  it('never runs early for a job without retryAfterHours', async () => {
    const { scheduler, runSpy } = jobWithResults([false], { retryAfterHours: undefined });
    scheduler.start();
    await scheduler.run();

    await vi.advanceTimersByTimeAsync(24 * HOUR_MS - 1);
    expect(runSpy).toHaveBeenCalledTimes(1);
  });

  it('starts runs despite a hung one, but skips a follow-up while one is going', async () => {
    const { scheduler, runSpy } = jobWithResults([false, false]);
    // The first run never settles; the second comes back unhealthy.
    runSpy.mockImplementationOnce(() => new Promise<void>(() => undefined));
    scheduler.start();
    void scheduler.run();
    await scheduler.run();
    expect(runSpy).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
    expect(runSpy).toHaveBeenCalledTimes(2);
    expect(logMessages('warn')).toContain('follow-up sync skipped, a run is still going');

    // The regular interval still runs.
    await vi.advanceTimersByTimeAsync(22 * HOUR_MS);
    expect(runSpy).toHaveBeenCalledTimes(3);
  });

  it('drops a pending follow-up when stopped', async () => {
    const { scheduler, runSpy } = jobWithResults([false]);
    scheduler.start();
    await scheduler.run();
    scheduler.stop();

    await vi.advanceTimersByTimeAsync(24 * HOUR_MS);
    expect(runSpy).toHaveBeenCalledTimes(1);
  });
});

describe('startScheduledSync', () => {
  afterEach(() => {
    db.exec('DELETE FROM availability_sources');
  });

  it("checks the catalog job's availability datasets", async () => {
    db.prepare(
      `INSERT INTO availability_sources (dataset, fetched_at, last_attempt_at, last_error)
       VALUES ('species', ?, ?, 'boom')`
    ).run(new Date().toISOString(), new Date().toISOString());

    const stop = startScheduledSync(logger as unknown as FastifyBaseLogger);
    try {
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalledWith(
          ['device-a'],
          expect.objectContaining({ title: 'Sync failing: Released Pokémon data', body: 'boom' })
        );
      });
    } finally {
      stop();
    }
  });
});
