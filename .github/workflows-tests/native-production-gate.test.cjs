'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const workflowPath = path.join(__dirname, '..', 'workflows', 'publish-native-production.yml');
const workflow = fs.readFileSync(workflowPath, 'utf8');

test('production Native release is manual and requires explicit HML evidence', () => {
  assert.match(workflow, /^on:\s*\n\s+workflow_dispatch:/m);
  assert.doesNotMatch(workflow, /^\s*(?:push|repository_dispatch|schedule):/m);
  assert.match(workflow, /source-sha:[\s\S]*?required: true[\s\S]*?hml-publish-run-id:[\s\S]*?required: true[\s\S]*?hml-smoke-run-id:[\s\S]*?required: true/);
});

test('read-only HML evidence verification completes before OIDC or production upload', () => {
  assert.match(workflow, /^  evidence:/m);
  assert.match(workflow, /run: node \.github\/scripts\/verify-native-production-evidence\.cjs/);
  assert.match(workflow, /GH_TOKEN: \$\{\{ secrets\.PAT_TOKEN \}\}/);
  assert.match(workflow, /^  build:\n    needs: evidence/m);
  assert.match(workflow, /role-to-assume: arn:aws:iam::510253726006:role\/vyracare-nf-dev-user-codeartifact-read/);
  assert.match(workflow, /build-webpack:production/);
  assert.match(workflow, /build:production/);
});

test('production publishes only the verified source SHA through pinned OIDC reusable workflows', () => {
  assert.match(workflow, /pilot-production-release-upload\.yml@e048a1393bd01df0a518bbf9099f8fd8abeba3de/);
  assert.match(workflow, /pilot-production-release-promote-current\.yml@e048a1393bd01df0a518bbf9099f8fd8abeba3de/);
  assert.match(workflow, /expected: current/);
  assert.match(workflow, /artifact-commit: \$\{\{ inputs\.source-sha \}\}/);
  assert.doesNotMatch(workflow, /AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY/);
});
