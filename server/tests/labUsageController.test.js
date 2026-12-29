const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
const originalTransaction = database.withTransaction;
let queryRows = [];
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return { rows: queryRows };
};
database.withTransaction = async (work) => work({
  query: async (...args) => calls.push(args),
});

const {
  computeBookingAttendanceState,
  getLabUsageLogs,
  checkInViaQr,
  deleteLabUsageLog,
} = require('../src/controllers/labUsageController');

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

test('attendance state distinguishes on-time, late, missed, and pending check-ins', () => {
  const start = '2026-03-01T10:00:00Z';
  const end = '2026-03-01T11:00:00Z';

  assert.deepEqual(computeBookingAttendanceState({
    start_time: start, end_time: end, checked_in_at: '2026-03-01T10:10:00Z',
  }), { attendance_status: 'on_time', late_minutes: 0 });
  assert.deepEqual(computeBookingAttendanceState({
    start_time: start, end_time: end, checked_in_at: '2026-03-01T10:21:00Z',
  }), { attendance_status: 'late', late_minutes: 21 });
  assert.deepEqual(computeBookingAttendanceState({ start_time: start, end_time: end }, new Date('2026-03-01T11:01:00Z')),
    { attendance_status: 'missed', late_minutes: 0 });
  assert.deepEqual(computeBookingAttendanceState({ start_time: start, end_time: end }, new Date('2026-03-01T10:30:00Z')),
    { attendance_status: 'pending_checkin', late_minutes: 0 });
});

test('getLabUsageLogs rejects unsupported roles and cross-user lecturer requests before querying', async () => {
  calls = [];
  const studentResponse = response();
  await getLabUsageLogs({ user: { role: 'student', user_id: 9 }, query: {} }, studentResponse);
  assert.equal(studentResponse.statusCode, 403);

  const lecturerResponse = response();
  await getLabUsageLogs({
    user: { role: 'lecturer', user_id: 9 },
    query: { user_id: '10' },
  }, lecturerResponse);
  assert.equal(lecturerResponse.statusCode, 403);
  assert.equal(calls.length, 0);
});

test('QR check-in requires a booking id before starting a transaction', async () => {
  calls = [];
  const res = response();
  await checkInViaQr({ user: { user_id: 9 }, body: {} }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
});

test('deleteLabUsageLog reports missing records without a transaction', async () => {
  queryRows = [];
  calls = [];
  const res = response();

  await deleteLabUsageLog({ params: { id: '404' }, user: { role: 'manager' } }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(calls.length, 1);
});

test('booking reset clears both attendance fields and its log atomically', async () => {
  calls = [];
  const res = response();

  await deleteLabUsageLog({ params: { id: 'B-42' }, user: { role: 'manager' } }, res);

  assert.equal(res.body.success, true);
  assert.equal(calls.length, 2);
  assert.match(calls[0][0], /UPDATE location_bookings/);
  assert.deepEqual(calls[0][1], [42]);
  assert.match(calls[1][0], /DELETE FROM lab_usage_logs/);
});
