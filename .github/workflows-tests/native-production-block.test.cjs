const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const workflowPath = path.join(__dirname, '..', 'workflows', 'publish-native-production.yml');
const workflow = fs.readFileSync(workflowPath, 'utf8');

test('Native production publisher fails closed before credentials or deployment', () => {
  assert.match(workflow, /^on:\s*\n\s+workflow_dispatch:\s*$/m);
  assert.doesNotMatch(workflow, /^\s*(?:push|repository_dispatch|schedule):/m);
  assert.match(workflow, /^  production-blocked:/m);
  assert.match(workflow, /exact source SHA and immutable artifact digest.*successful HML run and authenticated smoke/i);
  assert.match(workflow, /exit 1/);
  assert.doesNotMatch(workflow, /id-token:\s*write|configure-aws-credentials|aws-actions\//i);
  assert.doesNotMatch(workflow, /^\s*environment:/m);
  assert.doesNotMatch(workflow, /^\s*uses:/m);
  assert.doesNotMatch(workflow, /(?:npm\s+(?:ci|run)|npx\s+ng|aws\s+(?:s3|cloudfront))/i);
});
