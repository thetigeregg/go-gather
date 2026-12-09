// @vitest-environment node
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';

// buildApp() only registers routes, but importing api.ts would otherwise open
// the real server/data/gogather.db. The static routes never touch the database.
vi.mock('./db', () => ({ db: {} }));

const { buildApp } = await import('./api');

const serverDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const imagesDir = join(serverDir, 'data', 'images');
const otaBuildDir = join(serverDir, 'ota', 'ios', '__api-static-spec__');
const imageName = '__api-static-spec__.png';

let app: FastifyInstance;

beforeAll(async () => {
  mkdirSync(imagesDir, { recursive: true });
  writeFileSync(join(imagesDir, imageName), 'png');
  mkdirSync(otaBuildDir, { recursive: true });
  writeFileSync(join(otaBuildDir, 'manifest.json'), '{"nativeBuildNumber":"1"}');
  writeFileSync(join(otaBuildDir, 'bundle.zip'), 'zip');
  writeFileSync(join(otaBuildDir, '.env'), 'SECRET=1');

  app = buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  rmSync(join(imagesDir, imageName), { force: true });
  rmSync(otaBuildDir, { recursive: true, force: true });
});

describe('static routes', () => {
  it('serves sprites with an immutable long-lived cache', async () => {
    const res = await app.inject({ url: `/images/${imageName}` });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('serves the OTA manifest uncached so devices always see the latest bundle', async () => {
    const res = await app.inject({ url: '/ota/ios/__api-static-spec__/manifest.json' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ nativeBuildNumber: '1' });
    expect(res.headers['cache-control']).toBe('no-store, no-cache, must-revalidate');
    expect(res.headers['pragma']).toBe('no-cache');
    expect(res.headers['expires']).toBe('0');
  });

  it('serves OTA bundles without the manifest no-store headers', async () => {
    const res = await app.inject({ url: '/ota/ios/__api-static-spec__/bundle.zip' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).not.toContain('no-store');
    expect(res.headers['pragma']).toBeUndefined();
  });

  it('returns 404 for a missing OTA file', async () => {
    const res = await app.inject({ url: '/ota/ios/__api-static-spec__/missing.json' });

    expect(res.statusCode).toBe(404);
  });

  it('does not serve dotfiles from the static roots', async () => {
    const res = await app.inject({ url: '/ota/ios/__api-static-spec__/.env' });

    expect(res.statusCode).toBe(404);
  });
});
