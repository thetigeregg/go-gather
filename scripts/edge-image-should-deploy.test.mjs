import assert from 'node:assert/strict';
import test from 'node:test';

import {
  evaluateEdgeImageDeploy,
  matchesEdgeImagePath,
  parseEdgeImageShouldDeployArgs,
  resolveEdgeImageDeployDecision,
} from './edge-image-should-deploy.mjs';

const VERSION_ONLY_DIFF = [
  'diff --git a/package.json b/package.json',
  '--- a/package.json',
  '+++ b/package.json',
  '-  "version": "0.32.11",',
  '+  "version": "0.32.12",',
].join('\n');

const DEPENDENCY_DIFF = [
  VERSION_ONLY_DIFF,
  '-    "@angular/core": "^21.0.0",',
  '+    "@angular/core": "^21.1.0",',
].join('\n');

test('matchesEdgeImagePath matches edge/web build trees and manifests only', () => {
  assert.equal(matchesEdgeImagePath('edge/Caddyfile'), true);
  assert.equal(matchesEdgeImagePath('src/app/foo.ts'), true);
  assert.equal(matchesEdgeImagePath('shared/src/models.ts'), true);
  assert.equal(matchesEdgeImagePath('angular.json'), true);
  assert.equal(matchesEdgeImagePath('package.json'), true);
  assert.equal(matchesEdgeImagePath('server/src/api.ts'), false);
  assert.equal(matchesEdgeImagePath('ios/App/AppDelegate.swift'), false);
  // config/ and scripts/ hold iOS-only assets and scripts not read by `ng build`
  // (edge/Dockerfile doesn't copy them in) — excluded so unrelated iOS/release
  // changes don't trigger unnecessary edge image republishes.
  assert.equal(matchesEdgeImagePath('config/ios-live-update-public.pem'), false);
  assert.equal(matchesEdgeImagePath('scripts/write-environment-ios.mjs'), false);
});

test('evaluateEdgeImageDeploy publishes for edge/src/shared changes', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['edge/Caddyfile', 'server/src/api.ts'],
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['edge/Caddyfile']);
});

test('evaluateEdgeImageDeploy skips manifests whose only change is the release version bump', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['package.json', 'package-lock.json', 'CHANGELOG.md', 'server/src/api.ts'],
    manifestDiff: VERSION_ONLY_DIFF,
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, false);
  assert.deepEqual(decision.matchedPaths, []);
});

test('evaluateEdgeImageDeploy publishes when manifests change beyond the version', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['package.json', 'package-lock.json', 'CHANGELOG.md'],
    manifestDiff: DEPENDENCY_DIFF,
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['package.json', 'package-lock.json']);
});

test('evaluateEdgeImageDeploy publishes changed manifests when their diff is unreadable', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['package.json', 'package-lock.json'],
    manifestDiff: '',
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['package.json', 'package-lock.json']);
});

test('evaluateEdgeImageDeploy still publishes other edge paths alongside a version bump', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['package.json', 'src/app/foo.ts'],
    manifestDiff: VERSION_ONLY_DIFF,
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['src/app/foo.ts']);
});

test('resolveEdgeImageDeployDecision reads the manifest diff between the tags', () => {
  const calls = [];
  const execFileSyncFn = (_cmd, args) => {
    calls.push(args);
    return args.includes('--name-only') ? 'package.json\npackage-lock.json\n' : VERSION_ONLY_DIFF;
  };

  const decision = resolveEdgeImageDeployDecision({
    base: 'v0.32.11',
    head: 'v0.32.12',
    execFileSyncFn,
  });

  assert.equal(decision.shouldPublish, false);
  assert.deepEqual(calls[1], [
    'diff',
    'v0.32.11..v0.32.12',
    '--',
    'package.json',
    'package-lock.json',
  ]);
});

test('resolveEdgeImageDeployDecision skips the manifest diff when no manifest changed', () => {
  const calls = [];
  const execFileSyncFn = (_cmd, args) => {
    calls.push(args);
    return 'src/app/foo.ts\n';
  };

  const decision = resolveEdgeImageDeployDecision({
    base: 'v0.32.11',
    head: 'v0.32.12',
    execFileSyncFn,
  });

  assert.equal(decision.shouldPublish, true);
  assert.equal(calls.length, 1);
});

test('evaluateEdgeImageDeploy skips server-only changes', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['server/src/api.ts', 'ios/App/AppDelegate.swift'],
    hasPreviousTag: true,
  });

  assert.equal(decision.shouldPublish, false);
  assert.deepEqual(decision.matchedPaths, []);
});

test('evaluateEdgeImageDeploy publishes unconditionally when forced', () => {
  const decision = evaluateEdgeImageDeploy({ changedFiles: ['server/src/api.ts'], force: true });
  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['force']);
});

test('evaluateEdgeImageDeploy publishes unconditionally when no previous tag exists', () => {
  const decision = evaluateEdgeImageDeploy({
    changedFiles: ['server/src/api.ts'],
    hasPreviousTag: false,
  });
  assert.equal(decision.shouldPublish, true);
  assert.deepEqual(decision.matchedPaths, ['no-previous-tag']);
});

test('parseEdgeImageShouldDeployArgs parses all flags', () => {
  assert.deepEqual(
    parseEdgeImageShouldDeployArgs([
      '--base',
      'v1.0.0',
      '--head',
      'v1.1.0',
      '--github-output',
      '/tmp/out',
      '--force',
    ]),
    { base: 'v1.0.0', head: 'v1.1.0', githubOutput: '/tmp/out', force: true }
  );
});

test('parseEdgeImageShouldDeployArgs defaults when no flags given', () => {
  assert.deepEqual(parseEdgeImageShouldDeployArgs([]), {
    base: null,
    head: 'HEAD',
    githubOutput: null,
    force: false,
  });
});
