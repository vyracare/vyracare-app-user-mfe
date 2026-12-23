import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyNativeRollbackTarget } from './native-rollback-target.mjs';

const repository = 'vyracare/vyracare-app-dashboard-mfe';
const commit = '9a5d7e675f2de134c16012885a649c18cf96d8dd';
const baseRun = {
  id: 51005964232,
  repository: { full_name: repository },
  path: '.github/workflows/publish-native-dev.yml',
  head_branch: 'main',
  event: 'workflow_dispatch',
  status: 'completed',
  conclusion: 'success',
  head_sha: commit
};
const baseArtifact = {
  id: 1024,
  name: 'angular-dist',
  expired: false,
  size_in_bytes: 1491577,
  expires_at: '2026-12-29T08:01:59Z',
  workflow_run: { id: baseRun.id }
};
function fetchFor(run = baseRun, artifacts = [baseArtifact], status = 200) {
  const urls = [];
  const fetcher = async url => {
    urls.push(String(url));
    const isRun = String(url).endsWith(`/actions/runs/${baseRun.id}`);
    return { ok: status >= 200 && status < 300, status, json: async () => isRun ? run : { total_count: artifacts.length, artifacts } };
  };
  return { fetcher, urls };
}
const valid = overrides => ({
  repository,
  releaseRunId: String(baseRun.id),
  releaseCommit: commit,
  confirmation: 'ROLLBACK DEV',
  currentRunId: '51290000000',
  token: 'ghs_test_token_value_long_enough',
  fetcher: fetchFor().fetcher,
  ...overrides
});

test('accepts a successful prior main Dev publisher with one retained angular-dist artifact', async () => {
  const { fetcher, urls } = fetchFor();
  const result = await verifyNativeRollbackTarget(valid({ fetcher }));
  assert.deepEqual(result, {
    repository,
    runId: String(baseRun.id),
    commit,
    artifactName: 'angular-dist',
    artifactSize: 1491577,
    artifactExpiresAt: '2026-12-29T08:01:59Z'
  });
  assert.equal(urls.length, 2);
  assert.ok(urls[0].endsWith(`/actions/runs/${baseRun.id}`));
});

test('rejects a missing or incorrect confirmation phrase', async () => {
  await assert.rejects(verifyNativeRollbackTarget(valid({ confirmation: 'rollback' })), /Type ROLLBACK DEV/);
});

test('rejects malformed, current, or future workflow run IDs', async () => {
  for (const releaseRunId of ['0', '-1', 'abc', '51290000000']) {
    await assert.rejects(verifyNativeRollbackTarget(valid({ releaseRunId })), /Run IDs|older/);
  }
});

test('rejects a target that is not the successful main Dev publisher at the requested commit', async () => {
  const invalidRuns = [
    { ...baseRun, repository: { full_name: 'vyracare/another-repo' } },
    { ...baseRun, path: '.github/workflows/publish.yml' },
    { ...baseRun, head_branch: 'develop' },
    { ...baseRun, event: 'pull_request' },
    { ...baseRun, status: 'in_progress' },
    { ...baseRun, conclusion: 'failure' },
    { ...baseRun, head_sha: 'b'.repeat(40) }
  ];
  for (const run of invalidRuns) {
    await assert.rejects(verifyNativeRollbackTarget(valid({ fetcher: fetchFor(run).fetcher })));
  }
});

test('requires exactly one unexpired, nonempty artifact from the selected run', async () => {
  for (const artifacts of [[], [{ ...baseArtifact, expired: true }], [{ ...baseArtifact, size_in_bytes: 0 }], [baseArtifact, baseArtifact], [{ ...baseArtifact, workflow_run: { id: 7 } }]]) {
    await assert.rejects(verifyNativeRollbackTarget(valid({ fetcher: fetchFor(baseRun, artifacts).fetcher })));
  }
});

test('fails closed when GitHub API denies the run read', async () => {
  await assert.rejects(verifyNativeRollbackTarget(valid({ fetcher: fetchFor(baseRun, [], 403).fetcher })), /GitHub API validation failed/);
});

test('fails closed when the artifact list is incomplete or omits its source run', async () => {
  const incomplete = async url => {
    const isRun = String(url).endsWith(`/actions/runs/${baseRun.id}`);
    return { ok: true, status: 200, json: async () => isRun ? baseRun : { total_count: 2, artifacts: [baseArtifact] } };
  };
  const missingRun = { ...baseArtifact, workflow_run: undefined };
  await assert.rejects(verifyNativeRollbackTarget(valid({ fetcher: incomplete })), /complete artifact list/);
  await assert.rejects(verifyNativeRollbackTarget(valid({ fetcher: fetchFor(baseRun, [missingRun]).fetcher })), /different workflow run/);
});
