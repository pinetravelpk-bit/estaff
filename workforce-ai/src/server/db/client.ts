import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config';
import * as schema from './schema';

export type DB = NodePgDatabase<typeof schema>;
/** Either the shared connection or an open transaction. */
export type Tx = Parameters<Parameters<DB['transaction']>[0]>[0] | DB;

// Reuse one pool across Next.js hot reloads.
const globalStore = globalThis as unknown as { __wfPool?: pg.Pool; __wfDb?: DB };

export function getPool(): pg.Pool {
  if (!globalStore.__wfPool) {
    globalStore.__wfPool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
  }
  return globalStore.__wfPool;
}

export function getDb(): DB {
  if (!globalStore.__wfDb) globalStore.__wfDb = drizzle(getPool(), { schema });
  return globalStore.__wfDb;
}

export async function closeDb() {
  await globalStore.__wfPool?.end();
  globalStore.__wfPool = undefined;
  globalStore.__wfDb = undefined;
}

export { schema };
