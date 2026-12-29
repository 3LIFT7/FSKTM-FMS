const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
const originalTransaction = database.withTransaction;
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return { rows: [{ log_id: 1 }] };
};
database.withTransaction = async () => {
  throw new Error('Unexpected transaction');
};

const { getMaintenanceLogs, createMaintenanceLog } = require('../src/controllers/maintenanceController');
after(() => {
  database.query = originalQuery;
  database.withTransaction = originalTransaction;
});

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('maintenance logs bind facility and device filters and order upcoming reminders', async () => {
  calls = [];
  const res = response();
  await getMaintenanceLogs({ query: { location_id: 2, device_id: 3, upcoming_reminders: 'true' } }, res);
  assert.equal(res.body.count, 1);
  assert.deepEqual(calls[0][1], [2, 3]);
  assert.match(calls[0][0], /ORDER BY m\.scheduled_reminder_date ASC/);
});

test('maintenance logs require a description and a target before writing', async () => {
  calls = [];
  for (const body of [{ description: ' ' }, { description: 'Replace lamp' }]) {
    const res = response();
    await createMaintenanceLog({ body, user: { user_id: 2 } }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(calls.length, 0);
});
