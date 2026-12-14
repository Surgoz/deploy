const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const script = path.resolve(__dirname, '../scripts/06-smoke-test.js');
const stub = pathToFileURL(path.join(__dirname, 'friendbot-fetch-stub.mjs')).href;
const base = 'http://stub.local';

function run(t, args) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-args-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const log = path.join(cwd, 'requests');
  const result = spawnSync(process.execPath, ['--import', stub, script, ...args], {
    cwd,
    env: {
      ADMIN_API_KEY: 'test-admin-key',
      BACKEND_URL: base,
      FRIENDBOT_STUB_LOG: log,
      FRIENDBOT_STUB: JSON.stringify({ status: 503 }),
      SMOKE_READY_TIMEOUT_MS: '100',
    },
    encoding: 'utf8',
    timeout: 5000,
  });
  return { ...result, requested: fs.existsSync(log) };
}

test('rejects missing option values and unexpected arguments before fetch', (t) => {
  for (const args of [
    ['--report'],
    ['--frontend-url'],
    ['--report='],
    ['--frontend-url=  '],
    ['--report', '--frontend-url', base],
    ['--frontend-url', '--report=summary.json'],
    ['--unknown'],
    ['-x'],
    [base, base],
  ]) {
    const result = run(t, args);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Configuration error/, JSON.stringify(args));
    assert.equal(result.requested, false, JSON.stringify(args));
  }
});

test('accepts separate and inline values and reaches the mocked readiness check', (t) => {
  for (const args of [
    [base, '--frontend-url', base, '--report', 'summary.json'],
    ['--report=summary.json', '--frontend-url=' + base, base],
  ]) {
    const result = run(t, args);
    assert.equal(result.requested, true, result.stderr);
    assert.match(result.stderr, /Backend not ready/);
  }
});
