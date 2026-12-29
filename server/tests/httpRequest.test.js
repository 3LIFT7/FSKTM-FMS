const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const request = require('../scripts/httpRequest');

async function withServer(handler, run) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    return await run(port);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('request returns parsed JSON for successful responses', async () => {
  await withServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true }));
  }, async (port) => {
    const result = await request({ hostname: '127.0.0.1', port, path: '/', method: 'GET' });
    assert.deepEqual(result, { status: 200, data: { success: true } });
  });
});

test('request preserves non-JSON response bodies', async () => {
  await withServer((req, res) => {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('upstream unavailable');
  }, async (port) => {
    const result = await request({ hostname: '127.0.0.1', port, path: '/', method: 'GET' });
    assert.deepEqual(result, { status: 502, raw: 'upstream unavailable' });
  });
});

test('request serializes a JSON request body', async () => {
  await withServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ received: JSON.parse(body) }));
    });
  }, async (port) => {
    const payload = { deviceId: 7 };
    const result = await request({ hostname: '127.0.0.1', port, path: '/', method: 'POST' }, payload);
    assert.deepEqual(result.data, { received: payload });
  });
});
