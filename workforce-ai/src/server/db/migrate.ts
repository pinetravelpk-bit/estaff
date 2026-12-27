import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { getDb } from './client';

export async function runMigrations(folder = path.resolve(process.cwd(), 'drizzle')) {
  await migrate(getDb(), { migrationsFolder: folder });
}
