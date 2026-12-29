const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

let queryRows = [];
let queryCount = 0;
const originalQuery = database.query;
database.query = async () => {
  queryCount += 1;
  return { rows: queryRows };
};
const { createIssue } = require('../src/controllers/issuesController');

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

test('createIssue requires a non-empty description before querying the database', async () => {
  queryCount = 0;
  const res = response();

  await createIssue({ body: { description: '   ' } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /description is required/i);
  assert.equal(queryCount, 0);
});

test('createIssue requires a location or device target', async () => {
  queryCount = 0;
  const res = response();

  await createIssue({ body: { description: 'Broken equipment' } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /specify either a room location or device/i);
  assert.equal(queryCount, 0);
});

test('createIssue rejects references to a missing location', async () => {
  queryRows = [];
  const res = response();

  await createIssue({ body: { description: 'Broken projector', location_id: 42 } }, res);

  assert.equal(res.statusCode, 404);
  assert.match(res.body.error, /location does not exist/i);
  assert.equal(queryCount, 1);
});
