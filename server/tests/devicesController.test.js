const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
let rows = [];
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return { rows };
};

const { formatDeviceRow, getAllDevices, getDeviceById, createDevice } = require('../src/controllers/devicesController');

after(() => {
  database.query = originalQuery;
});

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('formatDeviceRow parses accessories, rounds staff ratings, and hides staff metrics from users', () => {
  const row = {
    accessories: '["Cable", "Case"]',
    loan_count: '8',
    rating_count: '3',
    avg_rating: '4.26',
  };

  assert.deepEqual(formatDeviceRow(row, true), {
    ...row,
    accessories: ['Cable', 'Case'],
    loan_count: 8,
    rating_count: 3,
    avg_rating: 4.3,
  });
  assert.deepEqual(formatDeviceRow(row, false), {
    ...row,
    accessories: ['Cable', 'Case'],
    loan_count: 0,
    rating_count: 0,
    avg_rating: null,
  });
});

test('getAllDevices binds category/status/location/search and applies loanable filter', async () => {
  calls = [];
  rows = [{ device_id: 2, accessories: '[]', loan_count: '2', rating_count: '1', avg_rating: '5' }];
  const res = response();

  await getAllDevices({
    query: { status: 'available', category: 'Media', location_id: '4', is_loanable: 'true', search: 'CAM' },
    user: { role: 'student' },
  }, res);

  assert.equal(res.body.count, 1);
  assert.match(calls[0][0], /d\.status = \$1/);
  assert.match(calls[0][0], /d\.category = \$2/);
  assert.match(calls[0][0], /d\.location_id = \$3/);
  assert.match(calls[0][0], /is_loanable, \(d\.location_id IS NULL\)\) = TRUE/);
  assert.deepEqual(calls[0][1], ['available', 'Media', '4', '%cam%']);
  assert.equal(res.body.devices[0].loan_count, 0);
});

test('getDeviceById returns 404 for a non-numeric id without querying', async () => {
  calls = [];
  const res = response();

  await getDeviceById({ params: { id: 'camera' } }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(calls.length, 0);
});

test('createDevice rejects missing fields and unsupported status before querying', async () => {
  calls = [];
  for (const body of [{}, { name: 'Camera', serial_number: 'CAM-1', status: 'lost' }]) {
    const res = response();
    await createDevice({ body }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(calls.length, 0);
});
