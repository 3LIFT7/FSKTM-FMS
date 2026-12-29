const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

let existingSettings = [];
const writes = [];
const originalQuery = database.query;
const originalTransaction = database.withTransaction;
database.query = async () => ({ rows: existingSettings });
database.withTransaction = async (work) => work({
  query: async (...args) => writes.push(args),
});
const { getSettings, updateSettings } = require('../src/controllers/settingsController');

after(() => {
  database.query = originalQuery;
  database.withTransaction = originalTransaction;
});

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('getSettings combines persisted values with defaults', async () => {
  existingSettings = [{ setting_key: 'operating_hours_start', setting_value: '09:00' }];
  const res = response();

  await getSettings({}, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.settings, {
    device_booking_requires_approval: 'true',
    operating_hours_start: '09:00',
    operating_hours_end: '20:00',
    max_booking_duration_hours: '4',
  });
});

test('updateSettings rejects missing, empty, unknown, and invalid settings before writing', async () => {
  for (const settings of [undefined, {}, [], { unknown_setting: 'x' }, { operating_hours_start: '25:00' }]) {
    const res = response();
    await updateSettings({ body: { settings } }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(writes.length, 0);
});

test('updateSettings rejects closing times that are not after opening times', async () => {
  existingSettings = [];
  const res = response();

  await updateSettings({ body: { settings: { operating_hours_end: '07:00' } } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /must be later than Opening Time/);
  assert.equal(writes.length, 0);
});

test('updateSettings persists validated settings and returns normalized values', async () => {
  existingSettings = [];
  writes.length = 0;
  const res = response();

  await updateSettings({ body: { settings: { operating_hours_start: ' 09:30 ', max_booking_duration_hours: '2.5' } } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.settings, { operating_hours_start: '09:30', max_booking_duration_hours: '2.5' });
  assert.equal(writes.length, 2);
});
