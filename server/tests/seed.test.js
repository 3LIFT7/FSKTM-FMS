const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const database = require('../src/config/db');
const migrations = require('../src/db/migrations');

const originalQuery = database.query;
const originalExec = database.exec;
const originalMigrate = migrations.runMigrations;
const calls = [];
database.query = async (sql, params = []) => {
  calls.push({ sql, params });
  if (sql.includes('SELECT location_id FROM locations WHERE code')) return { rows: [{ location_id: 1 }] };
  if (sql.includes('SELECT COUNT(*) as count FROM users')) return { rows: [{ count: '2' }] };
  return { rows: [] };
};
database.exec = async (sql) => calls.push({ exec: sql });
migrations.runMigrations = async () => calls.push({ migration: true });

const { seedDatabase } = require('../src/db/seed');

after(() => {
  database.query = originalQuery;
  database.exec = originalExec;
  migrations.runMigrations = originalMigrate;
});

test('seedDatabase applies schema steps then skips demo data when users already exist', async () => {
  const originalLog = console.log;
  console.log = () => {};
  try {
    await seedDatabase();
  } finally {
    console.log = originalLog;
  }

  assert.equal(calls.some((call) => call.exec?.includes('CREATE TABLE')), true);
  assert.equal(calls.some((call) => call.migration), true);
  assert.equal(calls.some((call) => call.sql?.includes('SELECT COUNT(*) as count FROM users')), true);
  assert.equal(calls.some((call) => call.sql?.includes('INSERT INTO users')), false);
});
