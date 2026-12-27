import { closeDb } from '../src/server/db/client';
import { runMigrations } from '../src/server/db/migrate';

runMigrations()
  .then(() => console.log('Migrations applied.'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
