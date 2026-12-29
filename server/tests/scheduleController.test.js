const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getNextWeekdayDate, importCsvSchedule, parseStrictTime } = require('../src/controllers/scheduleController');

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('parseStrictTime accepts valid 24-hour values and rejects malformed or out-of-range times', () => {
  assert.deepEqual(parseStrictTime('09:05'), { h: 9, m: 5, totalMinutes: 545 });
  assert.deepEqual(parseStrictTime('23:59'), { h: 23, m: 59, totalMinutes: 1439 });
  for (const value of ['9:5', '24:00', '12:60', '', null, '10:00 AM']) {
    assert.equal(parseStrictTime(value), null);
  }
});

test('getNextWeekdayDate rejects unknown weekdays and schedules valid days in the future', () => {
  assert.equal(getNextWeekdayDate('noday'), null);
  const nextMonday = getNextWeekdayDate('Monday');
  assert.equal(nextMonday.getDay(), 1);
  assert.ok(nextMonday.getTime() > Date.now());
  assert.equal(getNextWeekdayDate('Wednesday', 2).getDay(), 3);
});

test('importCsvSchedule requires an uploaded file before database work', async () => {
  const res = response();
  await importCsvSchedule({ file: null }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /upload a CSV timetable file/);
});
