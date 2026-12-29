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

const { submitFeedback, getLocationFeedback, getAllFeedback } = require('../src/controllers/feedbackController');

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

test('submitFeedback requires comments and a resolvable facility', async () => {
  calls = [];
  const noComments = response();
  await submitFeedback({ body: { location_id: 1, comments: ' ' } }, noComments);
  assert.equal(noComments.statusCode, 400);
  assert.equal(calls.length, 0);

  const noTarget = response();
  await submitFeedback({ body: { comments: 'Helpful room' } }, noTarget);
  assert.equal(noTarget.statusCode, 400);
  assert.equal(calls.length, 0);

  responses = [{ rows: [] }];
  const unknownCode = response();
  await submitFeedback({ body: { code: 'MISSING', comments: 'Helpful room' } }, unknownCode);
  assert.equal(unknownCode.statusCode, 400);
  assert.equal(calls.length, 1);
});

test('submitFeedback rejects ratings outside the supported 1-to-5 scale', async () => {
  calls = [];
  responses = [{ rows: [{ location_id: 4 }] }];
  const res = response();

  await submitFeedback({
    body: { location_id: 4, comments: 'Good facility', rating: 6 },
    user: { user_id: 2, name: 'Tester', email: 'tester@example.test', role: 'student' },
  }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /Overall rating must be an integer between 1 and 5/);
  assert.equal(calls.length, 1);
});

test('getLocationFeedback supports case-insensitive room codes and returns 404 for unknown rooms', async () => {
  calls = [];
  responses = [{ rows: [] }];
  const res = response();

  await getLocationFeedback({ params: { idOrCode: 'missing' } }, res);

  assert.equal(res.statusCode, 404);
  assert.match(calls[0][0], /UPPER\(code\) = UPPER\(\$1\)/);
  assert.deepEqual(calls[0][1], ['missing']);
});

test('getAllFeedback binds every supplied filter and returns a count', async () => {
  calls = [];
  const feedback = [{ feedback_id: 5 }];
  responses = [{ rows: feedback }];
  const res = response();

  await getAllFeedback({ query: {
    location_id: '4', floor: 'Second', category: 'Cleanliness', min_rating: '4',
  } }, res);

  assert.equal(res.body.count, 1);
  assert.deepEqual(calls[0][1], ['4', 'Second', 'Cleanliness', 4]);
  assert.match(calls[0][0], /f\.rating >= \$4/);
});
