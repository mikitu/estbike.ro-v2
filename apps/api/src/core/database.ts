import { Logger, OnApplicationShutdown } from '@nestjs/common';
import { Pool, types, type PoolClient } from 'pg';
import { databaseOptions } from './database-config';

export class Database implements OnApplicationShutdown {
  private constructor(readonly pool: Pool) {
    this.pool.on('error', () => new Logger(Database.name).error('An idle PostgreSQL connection failed'));
  }

  static async create() {
    const options = await databaseOptions();
    return new Database(new Pool({
      ...options,
      connectionTimeoutMillis: 5000,
      statement_timeout: 10000,
      max: 10,
      types: {
        getTypeParser: (oid, format) => oid === types.builtins.DATE && format !== 'binary'
          ? (value: string) => value
          : types.getTypeParser(oid, format),
      },
    }));
  }

  async transaction<T>(run: (connection: PoolClient) => Promise<T>): Promise<T> {
    const connection = await this.pool.connect();
    let discard = false;
    try {
      await connection.query('BEGIN');
      const result = await run(connection);
      await connection.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await connection.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      connection.release(discard);
    }
  }

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
