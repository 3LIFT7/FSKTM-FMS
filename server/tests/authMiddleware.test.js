const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const jwt = require('jsonwebtoken');
const database = require('../src/config/db');

const originalQuery = database.query;
const originalNodeEnv = process.env.NODE_ENV;
const originalJwtSecret = process.env.JWT_SECRET;
const secret = 'test-only-auth-secret-at-least-16-chars';
let activeUser = { user_id: 7, name: 'Reviewer', role: 'manager' };
database.query = async () => ({ rows: activeUser ? [activeUser] : [] });
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = secret;
const { authenticateToken, optionalAuth, requireRole, getJwtSecret } = require('../src/middleware/auth');

after(() => {
  database.query = originalQuery;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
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

test('getJwtSecret uses the configured secret and rejects weak production secrets', () => {
  assert.equal(getJwtSecret(), secret);
  const previousEnv = process.env.NODE_ENV;
  const previousSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'short';
    assert.throws(getJwtSecret, /strong, explicitly configured JWT_SECRET/);
  } finally {
    process.env.NODE_ENV = previousEnv;
    process.env.JWT_SECRET = previousSecret;
  }
});

test('authenticateToken rejects missing tokens and attaches a live user for valid tokens', async () => {
  const missingResponse = response();
  await authenticateToken({ headers: {} }, missingResponse, () => assert.fail('next should not run'));
  assert.equal(missingResponse.statusCode, 401);
  assert.equal(missingResponse.body.code, 'UNAUTHENTICATED');

  const req = { headers: { authorization: `Bearer ${jwt.sign({ user_id: 7 }, secret)}` } };
  let continued = false;
  await authenticateToken(req, response(), () => { continued = true; });
  assert.equal(continued, true);
  assert.deepEqual(req.user, activeUser);
});

test('authenticateToken rejects a deleted account and requireRole enforces authorization', async () => {
  activeUser = null;
  const missingUserResponse = response();
  const token = jwt.sign({ user_id: 99 }, secret);
  await authenticateToken({ headers: { authorization: `Bearer ${token}` } }, missingUserResponse, () => assert.fail('next should not run'));
  assert.equal(missingUserResponse.statusCode, 401);
  assert.equal(missingUserResponse.body.code, 'USER_NOT_FOUND');

  const forbidden = response();
  requireRole(['manager'])({ user: { role: 'student' } }, forbidden, () => assert.fail('next should not run'));
  assert.equal(forbidden.statusCode, 403);
  assert.equal(forbidden.body.code, 'FORBIDDEN');

  let continued = false;
  requireRole(['manager'])({ user: { role: 'manager' } }, response(), () => { continued = true; });
  assert.equal(continued, true);
  activeUser = { user_id: 7, name: 'Reviewer', role: 'manager' };
});

test('optionalAuth permits guests and ignores invalid tokens', async () => {
  const guestReq = { headers: {} };
  let continued = false;
  await optionalAuth(guestReq, response(), () => { continued = true; });
  assert.equal(guestReq.user, null);
  assert.equal(continued, true);

  const invalidReq = { headers: { authorization: 'Bearer invalid' } };
  await optionalAuth(invalidReq, response(), () => {});
  assert.equal(invalidReq.user, null);
});
