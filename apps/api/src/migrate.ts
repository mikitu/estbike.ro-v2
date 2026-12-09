import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Database } from './core/database';
import { migrationDirectory, migrationFiles } from './core/migrations';

async function migrate() {
  const database = await Database.create();
  try {
    const files = await migrationFiles();
    await database.transaction(async connection => {
      await connection.query("SELECT pg_advisory_xact_lock(hashtext('estbike-api'), hashtext(current_schema()))");
      await connection.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
      const { rows } = await connection.query<{ name: string }>('SELECT name FROM schema_migrations');
      const applied = new Set(rows.map(row => row.name));
      for (const file of files) {
        if (applied.has(file)) continue;
        await connection.query(await readFile(join(migrationDirectory, file), 'utf8'));
        await connection.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      }
    });
    console.log('Database migrations applied.');
  } finally {
    await database.onApplicationShutdown();
  }
}

void migrate().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Migration failed');
  process.exitCode = 1;
});
