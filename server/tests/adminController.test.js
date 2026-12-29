const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
let responses = [];
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return responses.shift() || { rows: [] };
};

const { getAllUsers, updateUserRole, deleteUser } = require('../src/controllers/adminController');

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

test('getAllUsers binds role and case-insensitive search filters and returns count', async () => {
  calls = [];
  const users = [{ user_id: 4, role: 'lecturer' }];
  responses = [{ rows: users }];
  const res = response();

  await getAllUsers({ query: { role: 'lecturer', search: 'ALI' } }, res);

  assert.equal(res.body.count, 1);
  assert.deepEqual(res.body.users, users);
  assert.match(calls[0][0], /role = \$1/);
  assert.match(calls[0][0], /LOWER\(matric_or_staff_id\) LIKE \$2/);
  assert.deepEqual(calls[0][1], ['lecturer', '%ali%']);
});

test('updateUserRole validates roles and prevents changing student account roles', async () => {
  calls = [];
  const invalid = response();
  await updateUserRole({ params: { id: '4' }, body: { role: 'owner' } }, invalid);
  assert.equal(invalid.statusCode, 400);
  assert.equal(calls.length, 0);

  responses = [{ rows: [{ role: 'student' }] }];
  const student = response();
  await updateUserRole({ params: { id: '4' }, body: { role: 'manager' } }, student);
  assert.equal(student.statusCode, 403);
  assert.equal(calls.length, 1);
});

test('updateUserRole returns 404 when the target account does not exist', async () => {
  calls = [];
  responses = [{ rows: [] }];
  const res = response();

  await updateUserRole({ params: { id: '404' }, body: { role: 'manager' } }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(calls.length, 1);
});

test('deleteUser prevents self-deletion before querying and handles missing accounts', async () => {
  calls = [];
  const selfDelete = response();
  await deleteUser({ params: { id: '7' }, user: { user_id: 7 } }, selfDelete);
  assert.equal(selfDelete.statusCode, 400);
  assert.equal(calls.length, 0);

  responses = [{ rows: [] }];
  const missing = response();
  await deleteUser({ params: { id: '404' }, user: { user_id: 7 } }, missing);
  assert.equal(missing.statusCode, 404);
});
