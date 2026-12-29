import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDeviceAllocationMode, getAllocationValues, normalizeDeviceAccessories } from '../src/utils/deviceAllocation.js';

test('device allocation distinguishes portable and assigned equipment', () => {
  assert.equal(getDeviceAllocationMode({ location_id: 4 }), 'room');
  assert.equal(getDeviceAllocationMode({ location_id: null }), 'pool');
  assert.deepEqual(getAllocationValues('pool', 4), { isLoanable: true, locationId: null });
  assert.deepEqual(getAllocationValues('room', '4'), { isLoanable: false, locationId: 4 });
  assert.equal(getAllocationValues('room', ''), null);
  assert.equal(getAllocationValues('room', '4abc'), null);
  assert.equal(getAllocationValues('unknown', 4), null);
});

test('device accessories support arrays, JSON, and older comma separated values', () => {
  assert.deepEqual(normalizeDeviceAccessories([' Cable ', '', null, 'Case']), ['Cable', 'Case']);
  assert.deepEqual(normalizeDeviceAccessories('["Cable", "Case"]'), ['Cable', 'Case']);
  assert.deepEqual(normalizeDeviceAccessories('Cable, Case'), ['Cable', 'Case']);
  assert.deepEqual(normalizeDeviceAccessories(null), []);
});
