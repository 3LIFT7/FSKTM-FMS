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
database.withTransaction = async () => {
  calls.push(['transaction']);
  return { success: true };
};

const { formatLoanRow, getDeviceLoans, requestDeviceLoan } = require('../src/controllers/deviceLoansController');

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

test('formatLoanRow parses accessories and hides staff-only return review fields from borrowers', () => {
  const row = {
    selected_accessories: '["Case", "Cable"]',
    device_accessories: 'Case,Cable',
    return_rating: 2,
    return_notes: 'Missing cable',
    return_condition: 'Missing Accessory',
  };

  assert.deepEqual(formatLoanRow(row, false), {
    ...row,
    selected_accessories: ['Case', 'Cable'],
    device_accessories: ['Case', 'Cable'],
    return_rating: null,
    device_rating: null,
    return_notes: null,
    device_review: null,
    return_condition: null,
  });
  assert.equal(formatLoanRow(null), null);
});

test('getDeviceLoans scopes student results and hides staff feedback fields', async () => {
  calls = [];
  rows = [{
    loan_id: 8,
    selected_accessories: '[]',
    device_accessories: '[]',
    return_rating: 1,
    return_notes: 'Damaged',
    return_condition: 'Damaged',
  }];
  const res = response();

  await getDeviceLoans({ user: { user_id: 12, role: 'student' }, query: { status: 'returned' } }, res);

  assert.equal(res.body.count, 1);
  assert.match(calls[0][0], /dl\.user_id = \$1/);
  assert.match(calls[0][0], /dl\.status = \$2/);
  assert.deepEqual(calls[0][1], [12, 'returned']);
  assert.equal(res.body.loans[0].return_rating, null);
  assert.equal(res.body.loans[0].return_notes, null);
});

test('requestDeviceLoan rejects missing, invalid, expired, and unapproved student requests before transactions', async () => {
  calls = [];
  const invalidRequests = [
    [{}, 400],
    [{ device_id: 1, expected_return_time: 'invalid', purpose: 'Study' }, 400],
    [{ device_id: 1, expected_return_time: '2020-01-01T10:00:00Z', purpose: 'Study' }, 400],
    [{ device_id: 1, expected_return_time: '2099-01-01T10:00:00Z', purpose: 'Study' }, 400],
  ];

  for (const [body, status] of invalidRequests) {
    const res = response();
    await requestDeviceLoan({ user: { user_id: 12, role: 'student' }, body }, res);
    assert.equal(res.statusCode, status);
  }
  assert.equal(calls.length, 0);
});
