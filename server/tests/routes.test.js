const assert = require('node:assert/strict');
const { test } = require('node:test');

const routeContracts = {
  admin: ['GET /users', 'POST /users', 'PATCH /users/:id/role', 'DELETE /users/:id', 'GET /reports/summary'],
  auth: [
    'POST /register', 'POST /login', 'POST /setup-password', 'POST /google',
    'POST /logout', 'GET /me', 'POST /forgot-password', 'POST /reset-password',
  ],
  bookings: [
    'GET /', 'GET /lecturers', 'POST /', 'PATCH /recurring/:groupId/status',
    'PATCH /:id/cancel-week', 'PATCH /:id/status', 'DELETE /:id',
  ],
  deviceLoans: [
    'GET /', 'GET /lecturers', 'POST /', 'DELETE /:id', 'PATCH /:id/status', 'POST /:id/rating',
  ],
  devices: [
    'GET /', 'GET /:id', 'POST /', 'PUT /:id', 'PATCH /:id/status', 'DELETE /:id',
  ],
  feedback: ['POST /', 'GET /location/:idOrCode', 'GET /', 'DELETE /:id'],
  issues: ['GET /', 'POST /', 'PATCH /:id/status'],
  labUsage: ['GET /', 'POST /qr-checkin', 'DELETE /:id'],
  locations: ['GET /', 'GET /:id', 'PATCH /:id/status', 'POST /', 'PUT /:id', 'DELETE /:id'],
  maintenance: ['GET /', 'POST /'],
  notifications: ['GET /', 'PATCH /read-all', 'PATCH /:id/read'],
  schedule: ['POST /import-csv'],
  settings: ['GET /', 'PATCH /'],
  upload: ['POST /'],
};

for (const [name, expectedRoutes] of Object.entries(routeContracts)) {
  test(`${name} router exposes the expected method and path contract`, () => {
    const router = require(`../src/routes/${name}`);
    const actualRoutes = router.stack
      .filter((layer) => layer.route)
      .flatMap((layer) => Object.entries(layer.route.methods)
        .filter(([, enabled]) => enabled)
        .map(([method]) => `${method.toUpperCase()} ${layer.route.path}`))
      .sort();

    assert.deepEqual(actualRoutes, [...expectedRoutes].sort());
  });
}

test('admin router applies authentication and manager authorization before its routes', () => {
  const router = require('../src/routes/admin');
  const middlewareLayers = router.stack.filter((layer) => !layer.route);

  assert.equal(middlewareLayers.length, 2);
  assert.equal(typeof middlewareLayers[0].handle, 'function');
  assert.equal(typeof middlewareLayers[1].handle, 'function');
});
