const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
const originalTransaction = database.withTransaction;
let queryResult = { rows: [] };
let queryCalls = [];
let transactionCalls = 0;
database.query = async (...args) => {
  queryCalls.push(args);
  return queryResult;
};
database.withTransaction = async (work) => {
  transactionCalls += 1;
  return work({ query: async () => ({ rows: [] }) });
};

const { getAllLocations, updateLocationStatus, createLocation } = require('../src/controllers/locationsController');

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

test('getAllLocations binds optional filters and reports the result count', async () => {
  queryCalls = [];
  queryResult = { rows: [{ location_id: 1 }, { location_id: 2 }] };
  const res = response();

  await getAllLocations({ query: { floor: 'Second', status: 'available', search: 'LAB' } }, res);

  assert.equal(res.body.count, 2);
  assert.deepEqual(res.body.locations, queryResult.rows);
  assert.match(queryCalls[0][0], /l\.floor = \$1/);
  assert.match(queryCalls[0][0], /l\.status = \$2/);
  assert.match(queryCalls[0][0], /LOWER\(l\.name\) LIKE \$3/);
  assert.deepEqual(queryCalls[0][1], ['Second', 'available', '%lab%']);
});

test('createLocation rejects missing fields, invalid floors, status, and capacities without querying', async () => {
  queryCalls = [];
  const invalidBodies = [
    {},
    { code: 'A1', name: 'Room', floor: 'Basement' },
    { code: 'A1', name: 'Room', floor: 'Second', status: 'broken' },
    { code: 'A1', name: 'Room', floor: 'Second', capacity: -1 },
    { code: 'A1', name: 'Room', floor: 'Second', capacity: 'large' },
  ];

  for (const body of invalidBodies) {
    const res = response();
    await createLocation({ body }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(queryCalls.length, 0);
});

test('createLocation rejects duplicate codes before attempting insertion', async () => {
  queryCalls = [];
  queryResult = { rows: [{ location_id: 1 }] };
  const res = response();

  await createLocation({ body: { code: ' DT2 ', name: 'Room', floor: 'Second' } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queryCalls.length, 1);
  assert.deepEqual(queryCalls[0][1], ['DT2']);
});

test('updateLocationStatus validates status before opening a transaction', async () => {
  transactionCalls = 0;
  const res = response();

  await updateLocationStatus({ params: { id: 1 }, body: { status: 'broken' } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(transactionCalls, 0);
});
