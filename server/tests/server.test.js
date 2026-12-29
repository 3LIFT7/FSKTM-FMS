const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const app = require('../src/server');

let server;
let baseUrl;

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('server health route responds without initializing or seeding the database', async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'FSKTM Integrated Facility Booking & Maintenance Management System');
  assert.ok(Number.isFinite(Date.parse(body.timestamp)));
});

test('server returns the central JSON 404 for unknown routes', async () => {
  const response = await fetch(`${baseUrl}/api/unknown`);

  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /application\/json/);
});
