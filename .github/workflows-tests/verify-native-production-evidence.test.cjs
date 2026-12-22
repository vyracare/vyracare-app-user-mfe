'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { verifyNativeProductionEvidence } = require('../scripts/verify-native-production-evidence.cjs');

const sourceSha = '1b94b5298049d690363b63d085096af2df2c5916';
const publishRunId = '51121319319';
const smokeRunId = '51122109800';
const smokeStartedAt = '2026-12-22T17:23:24Z';
const env = {
  GH_TOKEN: 'test-token',
  NATIVE_SOURCE_SHA: sourceSha,
  NATIVE_HML_PUBLISH_RUN_ID: publishRunId,
  NATIVE_HML_SMOKE_RUN_ID: smokeRunId,
  NATIVE_HML_POINTER_URL: 'https://d2bd6w4o0b92ro.cloudfront.net/pointers/hml/current.json',
};

function fixtureFetch({ publishOverrides = {}, smokeOverrides = {}, smokeConclusion = 'success', pointerSha = sourceSha } = {}) {
  const pointer = {
    environment: 'hml',
    revision: '10087c19-29e6-448d-8ef2-63e7869fd98a',
    nativeEntry: `https://d2bd6w4o0b92ro.cloudfront.net/releases/hml/${pointerSha}/${'7d938ed3deede38528b1fb92b744b1860c21b7a8dd12e45fae6830605cb5c095'}/native/remoteEntry.json`,
  };
  return async (url) => {
    if (url.endsWith(`/actions/runs/${publishRunId}`)) {
      return Response.json({
        path: '.github/workflows/publish-native-hml.yml',
        event: 'workflow_dispatch',
        head_branch: 'main',
        head_sha: sourceSha,
        conclusion: 'success',
        updated_at: '2026-12-22T17:22:00Z',
        ...publishOverrides,
      });
    }
    if (url.endsWith(`/actions/runs/${smokeRunId}/jobs?per_page=100`)) {
      return Response.json({ jobs: [
        { name: 'smoke-hml', conclusion: smokeConclusion },
        { name: 'smoke-dev', conclusion: 'skipped' },
        { name: 'smoke-production', conclusion: 'skipped' },
      ] });
    }
    if (url.endsWith(`/actions/runs/${smokeRunId}`)) {
      return Response.json({
        path: '.github/workflows/native-web-smoke.yml',
        event: 'workflow_dispatch',
        head_branch: 'main',
        conclusion: 'success',
        run_started_at: smokeStartedAt,
        ...smokeOverrides,
      });
    }
    if (url === env.NATIVE_HML_POINTER_URL) return Response.json(pointer);
    throw new Error(`Unexpected fixture URL: ${url}`);
  };
}

test('accepts a successful HML publication, later authenticated smoke, and matching current pointer', async () => {
  const result = await verifyNativeProductionEvidence({ env, fetchImpl: fixtureFetch() });
  assert.deepEqual(result, {
    sourceSha,
    hmlPublishRunId: publishRunId,
    hmlSmokeRunId: smokeRunId,
    hmlPointerRevision: '10087c19-29e6-448d-8ef2-63e7869fd98a',
    hmlArtifactDigest: '7d938ed3deede38528b1fb92b744b1860c21b7a8dd12e45fae6830605cb5c095',
  });
});

test('rejects a HML publication from a different source SHA', async () => {
  await assert.rejects(
    verifyNativeProductionEvidence({ env, fetchImpl: fixtureFetch({ publishOverrides: { head_sha: '0'.repeat(40) } }) }),
    /requested source SHA/,
  );
});

test('rejects an unsuccessful HML job', async () => {
  await assert.rejects(
    verifyNativeProductionEvidence({ env, fetchImpl: fixtureFetch({ smokeConclusion: 'failure' }) }),
    /did not pass the HML job exclusively/,
  );
});

test('rejects a smoke run that predates the HML publication', async () => {
  await assert.rejects(
    verifyNativeProductionEvidence({ env, fetchImpl: fixtureFetch({ smokeOverrides: { run_started_at: '2026-12-22T17:20:00Z' } }) }),
    /must start after/,
  );
});

test('rejects a current HML pointer that no longer targets the HML source SHA', async () => {
  await assert.rejects(
    verifyNativeProductionEvidence({ env, fetchImpl: fixtureFetch({ pointerSha: '0'.repeat(40) }) }),
    /current HML pointer/,
  );
});
