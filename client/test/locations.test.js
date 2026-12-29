import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fetchLocations } from '../src/utils/locations.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('fetchLocations returns the locations from a successful response', async () => {
  const locations = [{ id: 1, name: 'CISCO Lab' }];
  globalThis.fetch = async (url) => {
    assert.equal(url, '/api/locations');
    return { ok: true, json: async () => ({ success: true, locations }) };
  };

  assert.deepEqual(await fetchLocations(), locations);
});

test('fetchLocations reports HTTP failures with their status', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503 });

  await assert.rejects(fetchLocations(), /Failed to fetch locations \(503\)/);
});

test('fetchLocations reports unsuccessful API responses', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ success: false, message: 'Locations are unavailable' }),
  });

  await assert.rejects(fetchLocations(), /Locations are unavailable/);
});

test('fetchLocations propagates network errors', async () => {
  globalThis.fetch = async () => {
    throw new Error('Network unavailable');
  };

  await assert.rejects(fetchLocations(), /Network unavailable/);
});
