'use strict';

const API_ROOT = 'https://api.github.com';
const USER_REPO = 'vyracare/vyracare-app-user-mfe';
const MOBILE_REPO = 'vyracare/vyracare-app-mobile';
const HML_WORKFLOW = '.github/workflows/publish-native-hml.yml';
const SMOKE_WORKFLOW = '.github/workflows/native-web-smoke.yml';

async function readJson(fetchImpl, url, token) {
  const headers = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'vyracare-native-production-evidence-gate',
  };
  if (token) headers.authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error('Evidence service request failed.');
  }
  if (!response.ok) throw new Error(`Evidence service returned HTTP ${response.status}.`);
  try {
    return await response.json();
  } catch {
    throw new Error('Evidence service returned invalid JSON.');
  }
}

async function verifyNativeProductionEvidence({ env = process.env, fetchImpl = fetch } = {}) {
  const sourceSha = env.NATIVE_SOURCE_SHA || '';
  const publishRunId = env.NATIVE_HML_PUBLISH_RUN_ID || '';
  const smokeRunId = env.NATIVE_HML_SMOKE_RUN_ID || '';
  const token = env.GH_TOKEN || '';
  const pointerUrl = env.NATIVE_HML_POINTER_URL || '';

  if (!/^[a-f0-9]{40}$/.test(sourceSha)) throw new Error('A full lowercase source SHA is required.');
  if (!/^\d{1,20}$/.test(publishRunId)) throw new Error('A valid HML publish run ID is required.');
  if (!/^\d{1,20}$/.test(smokeRunId)) throw new Error('A valid HML smoke run ID is required.');
  if (!token) throw new Error('The read-only cross-repository GitHub token is unavailable.');
  if (!/^https:\/\/[a-z0-9.-]+\/pointers\/hml\/current\.json$/.test(pointerUrl)) {
    throw new Error('The HML pointer URL is invalid.');
  }

  const [publishRun, smokeRun, pointer] = await Promise.all([
    readJson(fetchImpl, `${API_ROOT}/repos/${USER_REPO}/actions/runs/${publishRunId}`, token),
    readJson(fetchImpl, `${API_ROOT}/repos/${MOBILE_REPO}/actions/runs/${smokeRunId}`, token),
    readJson(fetchImpl, pointerUrl, ''),
  ]);

  if (publishRun.path !== HML_WORKFLOW
      || publishRun.event !== 'workflow_dispatch'
      || publishRun.head_branch !== 'main'
      || publishRun.head_sha !== sourceSha
      || publishRun.conclusion !== 'success') {
    throw new Error('The supplied HML publish run does not prove a successful deployment of the requested source SHA.');
  }

  if (smokeRun.path !== SMOKE_WORKFLOW
      || smokeRun.event !== 'workflow_dispatch'
      || smokeRun.head_branch !== 'main'
      || smokeRun.conclusion !== 'success') {
    throw new Error('The supplied HML web smoke run is not a successful authenticated Native Federation smoke.');
  }

  const publishCompletedAt = Date.parse(publishRun.updated_at || '');
  const smokeStartedAt = Date.parse(smokeRun.run_started_at || '');
  if (!Number.isFinite(publishCompletedAt) || !Number.isFinite(smokeStartedAt) || smokeStartedAt < publishCompletedAt) {
    throw new Error('The HML smoke run must start after the HML publication completes.');
  }

  const jobsUrl = `${API_ROOT}/repos/${MOBILE_REPO}/actions/runs/${smokeRunId}/jobs?per_page=100`;
  const jobs = await readJson(fetchImpl, jobsUrl, token);
  if (!Array.isArray(jobs.jobs)) throw new Error('The HML smoke job evidence is missing.');
  const byName = new Map(jobs.jobs.map((job) => [job.name, job.conclusion]));
  if (byName.get('smoke-hml') !== 'success'
      || byName.get('smoke-dev') !== 'skipped'
      || byName.get('smoke-production') !== 'skipped') {
    throw new Error('The supplied smoke run did not pass the HML job exclusively.');
  }

  const entry = typeof pointer.nativeEntry === 'string' ? pointer.nativeEntry : '';
  const match = entry.match(/^https:\/\/d2bd6w4o0b92ro\.cloudfront\.net\/releases\/hml\/([a-f0-9]{40})\/([a-f0-9]{64})\/native\/remoteEntry\.json$/);
  if (pointer.environment !== 'hml' || !pointer.revision || !match || match[1] !== sourceSha) {
    throw new Error('The current HML pointer does not reference the requested source SHA.');
  }

  return {
    sourceSha,
    hmlPublishRunId: publishRunId,
    hmlSmokeRunId: smokeRunId,
    hmlPointerRevision: pointer.revision,
    hmlArtifactDigest: match[2],
  };
}

if (require.main === module) {
  verifyNativeProductionEvidence()
    .then((result) => {
      console.log(`Verified HML evidence: ${JSON.stringify(result)}`);
    })
    .catch((error) => {
      console.error(`Native production evidence rejected: ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { verifyNativeProductionEvidence };
