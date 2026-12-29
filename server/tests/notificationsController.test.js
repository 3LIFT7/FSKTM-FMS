const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

let queryResult = { rows: [] };
let queryError = null;
const queries = [];
const originalQuery = database.query;
database.query = async (...args) => {
  queries.push(args);
  if (queryError) throw queryError;
  return queryResult;
};
const controller = require('../src/controllers/notificationsController');

after(() => {
  database.query = originalQuery;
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

test('createUserNotification skips missing recipients and stringifies entity IDs', async () => {
  queries.length = 0;
  await controller.createUserNotification({ userId: null, title: 'ignored' });
  assert.equal(queries.length, 0);

  await controller.createUserNotification({ userId: 8, type: 'booking', title: 'Ready', message: 'Approved', entityId: 42 });
  assert.equal(queries.length, 1);
  assert.equal(queries[0][1][5], '42');
});

test('getNotifications returns rows and counts unread items', async () => {
  queryResult = { rows: [{ notification_id: 1, read_at: null }, { notification_id: 2, read_at: '2026-01-01' }] };
  queryError = null;
  const res = response();

  await controller.getNotifications({ user: { user_id: 8 } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.unread_count, 1);
  assert.equal(res.body.notifications.length, 2);
});

test('markNotificationRead returns 404 when the notification is not owned by the user', async () => {
  queryResult = { rows: [] };
  queryError = null;
  const res = response();

  await controller.markNotificationRead({ params: { id: '9' }, user: { user_id: 8 } }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error, 'Notification not found.');
});
