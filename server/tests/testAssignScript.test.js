const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const { run } = require('../scripts/test-assign');

const originalEmail = process.env.FSKTM_TECHNICIAN_EMAIL;
const originalPassword = process.env.FSKTM_TECHNICIAN_PASSWORD;

after(() => {
  if (originalEmail === undefined) delete process.env.FSKTM_TECHNICIAN_EMAIL;
  else process.env.FSKTM_TECHNICIAN_EMAIL = originalEmail;
  if (originalPassword === undefined) delete process.env.FSKTM_TECHNICIAN_PASSWORD;
  else process.env.FSKTM_TECHNICIAN_PASSWORD = originalPassword;
});

test('run refuses to make requests without technician credentials', async () => {
  delete process.env.FSKTM_TECHNICIAN_EMAIL;
  delete process.env.FSKTM_TECHNICIAN_PASSWORD;
  let requested = false;

  await assert.rejects(run(async () => { requested = true; }), /Set FSKTM_TECHNICIAN_EMAIL/);
  assert.equal(requested, false);
});

test('run uses the configured account and performs the targeted assignment request', async () => {
  process.env.FSKTM_TECHNICIAN_EMAIL = 'technician@example.test';
  process.env.FSKTM_TECHNICIAN_PASSWORD = 'test-password';
  const calls = [];

  await run(async (options, body) => {
    calls.push({ options, body });
    if (options.path === '/api/auth/login') return { data: { token: 'test-token' } };
    if (options.path === '/api/devices/37') {
      return { data: { device: { name: 'Test device', location_id: 2, is_loanable: false } } };
    }
    return { status: 200, data: { success: true } };
  });

  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0].body, {
    email: 'technician@example.test',
    password: 'test-password',
  });
  assert.equal(calls[1].options.path, '/api/locations/2');
  assert.deepEqual(calls[1].body.device_ids, [37]);
  assert.equal(calls[1].options.headers.Authorization, 'Bearer test-token');
  assert.equal(calls[2].options.path, '/api/devices/37');
});

test('run stops when authentication fails', async () => {
  process.env.FSKTM_TECHNICIAN_EMAIL = 'technician@example.test';
  process.env.FSKTM_TECHNICIAN_PASSWORD = 'test-password';
  let calls = 0;

  await assert.rejects(run(async () => {
    calls += 1;
    return { data: {} };
  }), /Technician login failed/);
  assert.equal(calls, 1);
});
