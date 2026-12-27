import pg from 'pg';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://workforce:workforce@127.0.0.1:5432/workforce_test';

/** Applies migrations to the test database once and empties it, so every run starts clean. */
export default async function setup() {
  process.env.DATABASE_URL = url;
  if (!/test/.test(new URL(url).pathname)) {
    throw new Error(`Refusing to run tests against "${new URL(url).pathname}": the database name must contain "test".`);
  }
  const { runMigrations } = await import('../src/server/db/migrate');
  const { closeDb } = await import('../src/server/db/client');
  await runMigrations();
  await closeDb();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('TRUNCATE organizations, users RESTART IDENTITY CASCADE');
  await client.end();
}
