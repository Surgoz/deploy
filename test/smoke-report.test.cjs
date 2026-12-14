const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('a readiness failure writes one sanitized failed check before exiting', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-report-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const report = path.join(dir, 'report.json');
  const stub = pathToFileURL(path.join(__dirname, 'friendbot-fetch-stub.mjs')).href;
  const script = path.resolve(__dirname, '../scripts/06-smoke-test.js');
  const result = spawnSync(process.execPath, ['--import', stub, script, '--report', report], {
    env: {
      ADMIN_API_KEY: 'example-admin-key',
      BACKEND_URL: 'http://stub.local',
      SMOKE_READY_TIMEOUT_MS: '100',
      FRIENDBOT_STUB: JSON.stringify({ throw: 'unavailable: example-admin-key' }),
    },
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(result.status, 1, result.stderr);
  const raw = fs.readFileSync(report, 'utf8');
  assert.doesNotMatch(raw + result.stderr + result.stdout, /example-admin-key/);
  const { passed, failed, checks } = JSON.parse(raw);
  assert.equal(passed, 0);
  assert.equal(failed, 1);
  assert.equal(checks.length, 1);
  assert.equal(checks[0].name, 'Backend readiness');
  assert.equal(checks[0].status, 'failed');
  assert.equal(checks[0].result, null);
  assert.ok(checks[0].durationMs >= 0);
  assert.match(checks[0].error, /unavailable: \[REDACTED\]/);
});
