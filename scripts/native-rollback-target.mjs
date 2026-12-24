import { appendFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const repositoryPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const shaPattern = /^[a-f0-9]{40}$/;
const runIdPattern = /^[1-9][0-9]*$/;
const confirmationPhrase = 'ROLLBACK DEV';
const publisherPath = '.github/workflows/publish-native-dev.yml';
const artifactName = 'angular-dist';

export async function verifyNativeRollbackTarget({
  repository,
  releaseRunId,
  releaseCommit,
  confirmation,
  currentRunId,
  token,
  fetcher = globalThis.fetch
}) {
  if (!repositoryPattern.test(repository || '')) throw new Error('Invalid repository');
  if (!runIdPattern.test(releaseRunId || '') || !runIdPattern.test(currentRunId || '')) {
    throw new Error('Run IDs must be positive decimal integers');
  }
  if (BigInt(releaseRunId) >= BigInt(currentRunId)) throw new Error('Target run must be older than the rollback run');
  if (!shaPattern.test(releaseCommit || '')) throw new Error('Target commit must be an exact lowercase SHA');
  if (confirmation !== confirmationPhrase) throw new Error('Type ROLLBACK DEV to confirm');
  if (typeof token !== 'string' || token.length < 20) throw new Error('GitHub Actions token is unavailable');
  if (typeof fetcher !== 'function') throw new Error('GitHub API client is unavailable');

  const api = `https://api.github.com/repos/${repository}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28'
  };
  const get = async url => {
    const response = await fetcher(url, { method: 'GET', headers });
    if (!response.ok) throw new Error(`GitHub API validation failed (${response.status})`);
    return response.json();
  };

  const run = await get(`${api}/actions/runs/${releaseRunId}`);
  if (run.id !== Number(releaseRunId)) throw new Error('GitHub returned a different workflow run');
  if (run.repository?.full_name?.toLowerCase() !== repository.toLowerCase()) throw new Error('Target run belongs to a different repository');
  if (run.path !== publisherPath || run.head_branch !== 'main') throw new Error('Target must come from the main Native Dev publisher');
  if (!['push', 'workflow_dispatch'].includes(run.event)) throw new Error('Target run was not a direct Dev publication');
  if (run.status !== 'completed' || run.conclusion !== 'success') throw new Error('Target publisher run did not complete successfully');
  if (run.head_sha !== releaseCommit) throw new Error('Target commit does not match the selected publisher run');

  const artifactResponse = await get(`${api}/actions/runs/${releaseRunId}/artifacts?per_page=100`);
  if (!Array.isArray(artifactResponse.artifacts) ||
      !Number.isSafeInteger(artifactResponse.total_count) ||
      artifactResponse.total_count !== artifactResponse.artifacts.length) {
    throw new Error('GitHub did not return the complete artifact list');
  }
  const matchingArtifacts = artifactResponse.artifacts.filter(artifact => artifact.name === artifactName);
  if (matchingArtifacts.length !== 1) throw new Error('Target run must contain exactly one Native build artifact');
  const artifact = matchingArtifacts[0];
  if (artifact.expired !== false || !Number.isSafeInteger(artifact.size_in_bytes) || artifact.size_in_bytes < 1) {
    throw new Error('Target Native build artifact is expired or empty');
  }
  if (artifact.workflow_run?.id !== Number(releaseRunId)) {
    throw new Error('Native build artifact belongs to a different workflow run');
  }

  return {
    repository,
    runId: releaseRunId,
    commit: releaseCommit,
    artifactName,
    artifactSize: artifact.size_in_bytes,
    artifactExpiresAt: artifact.expires_at
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const target = await verifyNativeRollbackTarget({
      repository: process.env.GITHUB_REPOSITORY,
      releaseRunId: process.env.RELEASE_RUN_ID,
      releaseCommit: process.env.RELEASE_COMMIT,
      confirmation: process.env.CONFIRMATION,
      currentRunId: process.env.GITHUB_RUN_ID,
      token: process.env.GITHUB_TOKEN
    });
    await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `Validated rollback target: run ${target.runId}, commit ${target.commit}, artifact ${target.artifactName} (${target.artifactSize} bytes, expires ${target.artifactExpiresAt}).\n`);
    console.log(`Validated previous Dev release run ${target.runId} at ${target.commit}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
