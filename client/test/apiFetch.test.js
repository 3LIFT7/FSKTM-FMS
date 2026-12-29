import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installApiFetchInterceptor } from '../src/utils/apiFetch.js';

function createBrowserWindow(responseStatus = 200) {
  const values = new Map([
    ['fsktm_auth_token', 'saved-token'],
    ['fsktm_user', '{"id":1}'],
  ]);
  const dispatched = [];
  const calls = [];
  const browserWindow = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      removeItem: (key) => values.delete(key),
    },
    CustomEvent: class CustomEvent { constructor(type) { this.type = type; } },
    dispatchEvent: (event) => dispatched.push(event.type),
    fetch: async (...args) => {
      calls.push(args);
      return { status: responseStatus };
    },
  };
  return { browserWindow, values, dispatched, calls };
}

test('API requests add bearer fallback and cookie credentials', async () => {
  const { browserWindow, calls } = createBrowserWindow();
  installApiFetchInterceptor(browserWindow);

  await browserWindow.fetch('/api/locations');
  const [, init] = calls[0];
  assert.equal(init.headers.get('Authorization'), 'Bearer saved-token');
  assert.equal(init.credentials, 'include');
});

test('explicit authorization and credentials are preserved', async () => {
  const { browserWindow, calls } = createBrowserWindow();
  installApiFetchInterceptor(browserWindow);

  await browserWindow.fetch('/api/locations', {
    headers: { Authorization: 'Bearer custom' },
    credentials: 'omit',
  });
  const [, init] = calls[0];
  assert.equal(init.headers.get('Authorization'), 'Bearer custom');
  assert.equal(init.credentials, 'omit');
});

test('non-API requests pass through without auth changes', async () => {
  const { browserWindow, calls } = createBrowserWindow();
  installApiFetchInterceptor(browserWindow);
  const init = { method: 'GET' };

  await browserWindow.fetch('/assets/logo.svg', init);
  assert.equal(calls[0][1], init);
});

test('protected API 401 clears the session and dispatches expiry', async () => {
  const { browserWindow, values, dispatched } = createBrowserWindow(401);
  installApiFetchInterceptor(browserWindow);

  await browserWindow.fetch('/api/locations');
  assert.equal(values.has('fsktm_auth_token'), false);
  assert.equal(values.has('fsktm_user'), false);
  assert.deepEqual(dispatched, ['fsktm-auth-expired']);
});

test('login 401 does not expire the existing session', async () => {
  const { browserWindow, values, dispatched } = createBrowserWindow(401);
  installApiFetchInterceptor(browserWindow);

  await browserWindow.fetch('/api/auth/login');
  assert.equal(values.get('fsktm_auth_token'), 'saved-token');
  assert.deepEqual(dispatched, []);
});
