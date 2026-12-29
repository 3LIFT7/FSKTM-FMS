const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');

const originalQuery = database.query;
let calls = [];
database.query = async (...args) => {
  calls.push(args);
  return { rows: [] };
};

const { login, register, validateUniversityEmail } = require('../src/controllers/authController');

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

test('validateUniversityEmail normalizes official student and faculty accounts', () => {
  assert.deepEqual(validateUniversityEmail('  Ai230182@STUDENT.UTHM.EDU.MY  '), {
    valid: true,
    role: 'student',
    matricNumber: 'AI230182',
    email: 'ai230182@student.uthm.edu.my',
  });
  assert.deepEqual(validateUniversityEmail('lecturer@uthm.edu.my'), {
    valid: true,
    role: 'lecturer',
    staffId: 'LECTURER',
    email: 'lecturer@uthm.edu.my',
  });
});

test('validateUniversityEmail rejects malformed, personal, and cross-portal addresses', () => {
  assert.equal(validateUniversityEmail('').valid, false);
  assert.match(validateUniversityEmail('ab@student.uthm.edu.my').error, /Invalid student email format/);
  assert.match(validateUniversityEmail('user@gmail.com').error, /Access Restricted/);
  assert.match(validateUniversityEmail('user@uthm.edu.my', 'student').error, /role mismatch/i);
  assert.match(validateUniversityEmail('AI230182@student.uthm.edu.my', 'lecturer').error, /role mismatch/i);
});

test('register rejects missing fields and staff role creation before database access', async () => {
  calls = [];
  for (const body of [{}, { name: 'User', email: 'u@student.uthm.edu.my', password: 'pass', role: 'manager' }]) {
    const res = response();
    await register({ body }, res);
    assert.ok([400, 403].includes(res.statusCode));
  }
  assert.equal(calls.length, 0);
});

test('login rejects absent credentials before database access', async () => {
  calls = [];
  const res = response();

  await login({ body: { email: '', password: '' } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
});
