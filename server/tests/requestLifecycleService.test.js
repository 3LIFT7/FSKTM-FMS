const { test, after } = require('node:test');
const assert = require('node:assert/strict');
process.env.PGLITE_DATA_DIR = 'memory://';
delete process.env.DATABASE_URL;
delete process.env.PGHOST;
const db = require('../src/config/db');
const { processExpiredRequests } = require('../src/services/requestLifecycleService');

after(async () => db.closeDb());

test('archives approved requests and notifies once when deleting expired unapproved requests', async () => {
  await db.exec(`
    CREATE TABLE locations (location_id int PRIMARY KEY, name text);
    CREATE TABLE devices (device_id int PRIMARY KEY, name text);
    CREATE TABLE location_bookings (booking_id int PRIMARY KEY, user_id int, location_id int,
      end_time timestamptz, status text, approved_by int, archived_at timestamptz);
    CREATE TABLE device_bookings (loan_id int PRIMARY KEY, user_id int, device_id int,
      expected_return_time timestamptz, status text, approved_by int, archived_at timestamptz);
    CREATE TABLE user_notifications (user_id int, type text, title text, message text,
      entity_type text, entity_id text);
    INSERT INTO locations VALUES (1, 'Lab A');
    INSERT INTO devices VALUES (1, 'Camera');
    INSERT INTO location_bookings VALUES
      (1, 10, 1, now() - interval '1 hour', 'approved', 2, null),
      (2, 11, 1, now(), 'pending', null, null),
      (3, 12, 1, now() + interval '1 day', 'pending', null, null);
    INSERT INTO device_bookings VALUES
      (1, 10, 1, now() - interval '1 hour', 'approved', 2, null),
      (2, 11, 1, now() - interval '1 hour', 'pending_lecturer', null, null),
      (3, 12, 1, now() - interval '1 hour', 'checked_out', 2, null),
      (4, 13, 1, now() - interval '1 hour', 'returned', 2, null),
      (5, 14, 1, now() + interval '1 day', 'pending_technician', null, null);
  `);
  await processExpiredRequests();
  const rooms = (await db.query('SELECT * FROM location_bookings ORDER BY booking_id')).rows;
  const loans = (await db.query('SELECT * FROM device_bookings ORDER BY loan_id')).rows;
  assert.deepEqual(rooms.map(r => r.booking_id), [1, 3]);
  assert.ok(rooms[0].archived_at);
  assert.equal(rooms[1].archived_at, null);
  assert.deepEqual(loans.map(r => r.loan_id), [1, 3, 4, 5]);
  assert.ok(loans[0].archived_at);
  assert.equal(loans[1].archived_at, null);
  assert.ok(loans[2].archived_at);
  assert.equal(loans[3].archived_at, null);
  await processExpiredRequests();
  const notifications = (await db.query('SELECT * FROM user_notifications ORDER BY entity_type')).rows;
  assert.equal(notifications.length, 2);
  assert.ok(notifications.every(n => n.user_id === 11 && n.message.includes('without approval')));
});

test('notification failure rolls back deletion and archival', async () => {
  await db.exec(`
    INSERT INTO location_bookings VALUES (4, 15, 1, now() - interval '1 hour', 'pending', null, null);
    INSERT INTO location_bookings VALUES (5, 16, 1, now() - interval '1 hour', 'approved', 2, null);
    ALTER TABLE user_notifications ADD CONSTRAINT test_failure CHECK (user_id <> 15);
  `);
  await assert.rejects(processExpiredRequests());
  const rows = (await db.query('SELECT * FROM location_bookings WHERE booking_id IN (4, 5) ORDER BY booking_id')).rows;
  assert.equal(rows.length, 2);
  assert.ok(rows.every(r => r.archived_at === null));
});
