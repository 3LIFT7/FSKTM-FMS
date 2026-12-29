const assert = require('node:assert/strict');
const { test } = require('node:test');
const { run } = require('../scripts/sync-devices');

const originalEmail = process.env.FSKTM_TECHNICIAN_EMAIL;
const originalPassword = process.env.FSKTM_TECHNICIAN_PASSWORD;
const originalLog = console.log;
const originalError = console.error;

test('sync device script requires credentials before issuing requests', async () => {
  delete process.env.FSKTM_TECHNICIAN_EMAIL;
  delete process.env.FSKTM_TECHNICIAN_PASSWORD;

  await assert.rejects(run(async () => assert.fail('request must not be called')), /Set FSKTM_TECHNICIAN_EMAIL/);
});

test('sync device script authenticates and posts the router and four fixed devices', async () => {
  process.env.FSKTM_TECHNICIAN_EMAIL = 'tech@example.test';
  process.env.FSKTM_TECHNICIAN_PASSWORD = 'test-password';
  console.log = () => {};
  console.error = () => {};
  const requests = [];

  try {
    await run(async (options, body) => {
      requests.push({ options, body });
      if (options.path === '/api/auth/login') return { data: { token: 'test-token' } };
      return { status: 200, data: { success: true } };
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }

  assert.equal(requests.length, 6);
  assert.equal(requests[0].options.path, '/api/auth/login');
  assert.equal(requests[1].options.path, '/api/devices/1');
  assert.deepEqual(requests.slice(2).map(({ options }) => options.path), Array(4).fill('/api/devices'));
  assert.ok(requests.slice(1).every(({ options }) => options.headers.Authorization === 'Bearer test-token'));
});

test.after(() => {
  if (originalEmail === undefined) delete process.env.FSKTM_TECHNICIAN_EMAIL;
  else process.env.FSKTM_TECHNICIAN_EMAIL = originalEmail;
  if (originalPassword === undefined) delete process.env.FSKTM_TECHNICIAN_PASSWORD;
  else process.env.FSKTM_TECHNICIAN_PASSWORD = originalPassword;
});
