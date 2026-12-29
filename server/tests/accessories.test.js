const assert = require('node:assert/strict');
const { test } = require('node:test');
const { parseAccessories, serializeAccessories } = require('../src/utils/accessories');

test('parseAccessories normalizes array and JSON-array values', () => {
  assert.deepEqual(parseAccessories([' HDMI ', '', 'Mouse']), ['HDMI', 'Mouse']);
  assert.deepEqual(parseAccessories('[" HDMI ", "Mouse"]'), ['HDMI', 'Mouse']);
});

test('parseAccessories preserves support for legacy comma-separated values', () => {
  assert.deepEqual(parseAccessories(' HDMI, Mouse ,, Adapter '), ['HDMI', 'Mouse', 'Adapter']);
});

test('parseAccessories returns an empty list for empty and unsupported values', () => {
  assert.deepEqual(parseAccessories('  '), []);
  assert.deepEqual(parseAccessories(null), []);
  assert.deepEqual(parseAccessories({}), []);
});

test('serializeAccessories emits normalized JSON or null for no items', () => {
  assert.equal(serializeAccessories('HDMI, Mouse'), '["HDMI","Mouse"]');
  assert.equal(serializeAccessories([]), null);
});
