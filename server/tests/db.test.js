const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');

const originalEnv = {
  databaseUrl: process.env.DATABASE_URL,
  pgHost: process.env.PGHOST,
  dataDir: process.env.PGLITE_DATA_DIR,
};

process.env.PGLITE_DATA_DIR = 'memory://';
delete process.env.DATABASE_URL;
delete process.env.PGHOST;

const { query, exec, withTransaction, closeDb } = require('../src/config/db');

before(async () => {
  await exec('CREATE TABLE db_test_records (id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
});

after(async () => {
  await closeDb();
  for (const [key, value] of Object.entries({
    DATABASE_URL: originalEnv.databaseUrl,
    PGHOST: originalEnv.pgHost,
    PGLITE_DATA_DIR: originalEnv.dataDir,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('query returns rows and a normalized row count', async () => {
  const inserted = await query(
    'INSERT INTO db_test_records (id, value) VALUES ($1, $2) RETURNING id, value',
    [1, 'first'],
  );

  assert.deepEqual(inserted.rows, [{ id: 1, value: 'first' }]);
  assert.equal(inserted.rowCount, 1);
});

test('exec runs statements without returning a result', async () => {
  assert.equal(await exec("INSERT INTO db_test_records (id, value) VALUES (2, 'second')"), undefined);
  assert.equal((await query('SELECT id FROM db_test_records ORDER BY id')).rowCount, 2);
});

test('withTransaction commits callback writes and returns its result', async () => {
  const result = await withTransaction(async (tx) => {
    await tx.query('INSERT INTO db_test_records (id, value) VALUES ($1, $2)', [3, 'committed']);
    return 'transaction result';
  });

  assert.equal(result, 'transaction result');
  assert.equal((await query('SELECT id FROM db_test_records WHERE id = 3')).rowCount, 1);
});

test('withTransaction rolls back writes and preserves callback errors', async () => {
  const originalError = new Error('abort transaction');

  await assert.rejects(withTransaction(async (tx) => {
    await tx.query('INSERT INTO db_test_records (id, value) VALUES ($1, $2)', [4, 'rolled back']);
    throw originalError;
  }), (error) => error === originalError);

  assert.equal((await query('SELECT id FROM db_test_records WHERE id = 4')).rowCount, 0);
});

test('concurrent transactions are serialized on the embedded database', async () => {
  await Promise.all([5, 6, 7].map((id) => withTransaction(async (tx) => {
    await tx.query('INSERT INTO db_test_records (id, value) VALUES ($1, $2)', [id, `row ${id}`]);
  })));

  assert.equal((await query('SELECT id FROM db_test_records WHERE id BETWEEN 5 AND 7')).rowCount, 3);
});
