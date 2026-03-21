import { createPool, type DatabasePool } from 'slonik';
import { createPgDriverFactory } from '@slonik/pg-driver';

const driverFactory = createPgDriverFactory();

let poolInstance: DatabasePool | null = null;

export async function getPool(): Promise<DatabasePool> {
  if (!poolInstance) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is required');
    }
    poolInstance = await createPool(databaseUrl, { driverFactory });
  }
  return poolInstance;
}
