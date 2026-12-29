import test from 'node:test';
import assert from 'node:assert/strict';
import { readStaffDarkModePreference, STAFF_THEME_STORAGE_KEY } from '../utils/staffTheme.js';

test('readStaffDarkModePreference defaults to false when unset', () => {
  const store = new Map();
  const mockStorage = { getItem: (key) => store.get(key) ?? null };

  assert.equal(readStaffDarkModePreference(mockStorage), false);
});

test('readStaffDarkModePreference returns true when persisted as true', () => {
  const store = new Map([[STAFF_THEME_STORAGE_KEY, 'true']]);
  const mockStorage = { getItem: (key) => store.get(key) ?? null };

  assert.equal(readStaffDarkModePreference(mockStorage), true);
});

test('readStaffDarkModePreference returns false when storage throws', () => {
  const mockStorage = {
    getItem: () => {
      throw new Error('storage blocked');
    },
  };

  assert.equal(readStaffDarkModePreference(mockStorage), false);
});
