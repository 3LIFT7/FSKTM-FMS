import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATE_FORMAT, DATE_TIME_FORMAT, TIME_FORMAT, formatDate, formatDateTime, formatTime } from '../src/utils/date.js';
import { getDashboardForRole, getRedirectDestination } from '../src/utils/navigation.js';
import { FLOOR_PLANS } from '../src/pages/map/floorData.js';
import { theme } from '../src/theme.js';

function installSessionStorage() {
  const values = new Map();
  const previous = globalThis.sessionStorage;
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  return () => {
    if (previous === undefined) delete globalThis.sessionStorage;
    else globalThis.sessionStorage = previous;
  };
}

test('date formatters handle valid, missing, and invalid values', () => {
  const date = '2026-01-03T16:05:00';
  assert.equal(formatDate(date), '03/01/2026');
  assert.equal(formatTime(date), '16:05');
  assert.equal(formatDateTime(date), `03/01/2026 16:05`);
  assert.equal(formatDate(date, 'YYYY'), '2026');
  assert.equal(formatDate(date, null), '03/01/2026');
  assert.equal(formatTime(date, null), '16:05');
  assert.equal(formatDateTime(date, null), '03/01/2026 16:05');
  assert.equal(formatDate(null), '-');
  assert.equal(formatTime('not-a-date'), '-');
  assert.equal(formatDateTime('not-a-date'), '-');
  assert.equal(DATE_FORMAT, 'DD/MM/YYYY');
  assert.equal(TIME_FORMAT, 'HH:mm');
  assert.equal(DATE_TIME_FORMAT, 'DD/MM/YYYY HH:mm');
});

test('role dashboards map to their expected destinations', () => {
  assert.equal(getDashboardForRole('student'), '/student');
  assert.equal(getDashboardForRole('lecturer'), '/lecturer');
  assert.equal(getDashboardForRole('technician'), '/staff');
  assert.equal(getDashboardForRole('manager'), '/staff');
  assert.equal(getDashboardForRole('unknown'), '/student');
});

test('redirect destinations keep only intended local deep links', () => {
  const restore = installSessionStorage();
  try {
    assert.equal(
      getRedirectDestination({ state: { from: { pathname: '/room-feedback', search: '?code=MRM', hash: '#form' } } }),
      '/room-feedback?code=MRM#form',
    );
    assert.equal(getRedirectDestination({ state: { from: '/dashboard' } }, '/staff'), '/staff');
    assert.equal(getRedirectDestination({ search: '?redirect=https://example.com' }, '/student'), '/student');
    assert.equal(getRedirectDestination({ search: '?from=/qr?room=PTM' }), '/qr?room=PTM');

    sessionStorage.setItem('fsktm_logged_out', '1');
    assert.equal(getRedirectDestination({ state: { from: '/qr?room=PTM' } }, '/lecturer'), '/lecturer');
    assert.equal(sessionStorage.getItem('fsktm_logged_out'), null);
  } finally {
    restore();
  }
});

test('floor plans expose complete room data and preserve legacy library aliases', () => {
  assert.equal(FLOOR_PLANS['Blok L Perpustakaan'], FLOOR_PLANS.Library);
  assert.equal(FLOOR_PLANS['Blok L, Perpustakaan'], FLOOR_PLANS.Library);

  for (const [building, floor] of Object.entries(FLOOR_PLANS)) {
    const rooms = floor.allRooms || [
      ...(floor.westWing?.rowTop || []),
      ...(floor.westWing?.rowBottom || []),
      ...(floor.eastWing?.rowTop || []),
      ...(floor.eastWing?.rowBottom || []),
    ];
    assert.ok(rooms.length > 0, `${building} should contain room data`);
    for (const room of rooms) {
      assert.ok(room.code, `${building} has a room without a code`);
      assert.ok(room.name, `${building}/${room.code} has no name`);
      assert.ok(Number.isFinite(room.capacity), `${building}/${room.code} has invalid capacity`);
    }
  }
});

test('Ant Design theme exposes the required shared design tokens', () => {
  assert.equal(theme.token.colorPrimary, '#203F91');
  assert.equal(theme.token.borderRadius, 8);
  assert.equal(theme.token.fontFamily, 'Inter, system-ui, sans-serif');
  assert.ok(theme.components.Table);
  assert.ok(theme.components.Button);
});
