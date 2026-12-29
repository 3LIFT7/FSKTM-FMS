const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
const originalTransaction = database.withTransaction;
let rows = [];
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return { rows };
};
database.withTransaction = async (work) => {
  calls.push(['transaction']);
  return work({ query: async (...args) => ({ rows: [] }) });
};

const { createBooking, deleteBooking } = require('../src/controllers/bookingsController');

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

const validBooking = {
  location_id: 1,
  start_time: '2026-03-03T10:00:00+08:00',
  end_time: '2026-03-03T11:00:00+08:00',
  purpose: 'Project meeting',
  course_id: 'WIF3001',
  course_name: 'Software Engineering',
};

test('createBooking validates required fields, dates, duration ordering, and Malaysia date boundary', async () => {
  const invalid = [
    [{ ...validBooking, purpose: '  ' }, 400],
    [{ ...validBooking, start_time: 'invalid' }, 400],
    [{ ...validBooking, end_time: '2026-03-03T09:00:00+08:00' }, 400],
    [{ ...validBooking, end_time: '2026-03-04T01:00:00+08:00' }, 400],
  ];
  calls = [];
  for (const [body, expectedStatus] of invalid) {
    const res = response();
    await createBooking({ body, user: { user_id: 3, role: 'student' } }, res);
    assert.equal(res.statusCode, expectedStatus);
  }
  assert.equal(calls.length, 0);
});

test('createBooking restricts recurring student requests and requires course details', async () => {
  calls = [];
  const recurring = response();
  await createBooking({
    body: { ...validBooking, is_recurring: true },
    user: { user_id: 3, role: 'student' },
  }, recurring);
  assert.equal(recurring.statusCode, 403);

  const missingCourse = response();
  await createBooking({
    body: { ...validBooking, course_id: '', course_name: '' },
    user: { user_id: 3, role: 'student' },
  }, missingCourse);
  assert.equal(missingCourse.statusCode, 400);
  assert.equal(calls.length, 0);
});

test('deleteBooking rejects missing and foreign-owned bookings before cancellation', async () => {
  calls = [];
  rows = [];
  const missing = response();
  await deleteBooking({ params: { id: '1' }, query: {}, user: { user_id: 3, role: 'student' } }, missing);
  assert.equal(missing.statusCode, 404);

  calls = [];
  rows = [{ booking_id: 1, user_id: 9, recurrence_group_id: null, status: 'approved' }];
  const forbidden = response();
  await deleteBooking({ params: { id: '1' }, query: {}, user: { user_id: 3, role: 'student' } }, forbidden);
  assert.equal(forbidden.statusCode, 403);
  assert.equal(calls.length, 1);
});
