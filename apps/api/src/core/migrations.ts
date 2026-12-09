import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export const migrationDirectory = join(__dirname, '../../db');

export async function migrationFiles() {
  return (await readdir(migrationDirectory)).filter(name => /^\d+_[a-z_]+\.sql$/.test(name)).sort();
}
