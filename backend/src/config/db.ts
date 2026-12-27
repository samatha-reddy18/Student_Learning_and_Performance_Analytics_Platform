import fs from 'fs';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from './env.js';

export interface DbClient {
  query<T extends QueryResultRow = any>(text: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
}

// PGlite is ESM-only; use `any` so we can dynamic-import it without
// triggering TS1542 (type import of ESM from CJS module).
// In production on Render, DATABASE_URL is always set so PGlite is never loaded.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pgPool: Pool | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pgliteInstance: any = null;
let dbMode: 'postgres' | 'pglite' | null = null;

export function getDbMode(): 'postgres' | 'pglite' | null {
  return dbMode;
}

export async function initDatabase(): Promise<void> {
  if (dbMode) return;

  if (env.databaseUrl) {
    pgPool = new Pool({
      connectionString: env.databaseUrl,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: env.databaseUrl.includes('localhost') || env.databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });
    pgPool.on('error', (err) => {
      console.error('[DB] Unexpected idle PostgreSQL client error:', err.message);
    });
    await pgPool.query('SELECT 1');
    dbMode = 'postgres';
    console.log('[DB] Connected to external PostgreSQL via DATABASE_URL');
  } else {
    fs.mkdirSync(env.pgliteDataDir, { recursive: true });
    // Dynamic import keeps PGlite (ESM-only) out of the static CJS require graph
    const { PGlite } = await import('@electric-sql/pglite');
    pgliteInstance = new PGlite(env.pgliteDataDir);
    await pgliteInstance.waitReady;
    dbMode = 'pglite';
    console.log(`[DB] Connected to embedded PostgreSQL (PGlite) at ${env.pgliteDataDir}`);
  }
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  if (!dbMode) await initDatabase();

  if (dbMode === 'postgres' && pgPool) {
    const res: QueryResult<T> = await pgPool.query<T>(text, params);
    return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
  }

  if (dbMode === 'pglite' && pgliteInstance) {
    const res = await pgliteInstance.query(text, params) as { rows: T[]; affectedRows?: number };
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  throw new Error('Database not initialized');
}

export async function execSql(sql: string): Promise<void> {
  if (!dbMode) await initDatabase();

  if (dbMode === 'postgres' && pgPool) {
    await pgPool.query(sql);
    return;
  }

  if (dbMode === 'pglite' && pgliteInstance) {
    await pgliteInstance.exec(sql);
    return;
  }

  throw new Error('Database not initialized');
}

export async function withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  if (!dbMode) await initDatabase();

  if (dbMode === 'postgres' && pgPool) {
    const client: PoolClient = await pgPool.connect();
    try {
      await client.query('BEGIN');
      const wrapped: DbClient = {
        async query<R extends QueryResultRow = any>(text: string, params: any[] = []) {
          const res = await client.query<R>(text, params);
          return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
        },
        async exec(sql: string) {
          await client.query(sql);
        },
      };
      const result = await fn(wrapped);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  if (dbMode === 'pglite' && pgliteInstance) {
    return pgliteInstance.transaction(async (tx: any) => {
      const wrapped: DbClient = {
        async query<R extends QueryResultRow = any>(text: string, params: any[] = []) {
          const res = await tx.query(text, params) as { rows: R[]; affectedRows?: number };
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
        async exec(sql: string) {
          await tx.exec(sql);
        },
      };
      return fn(wrapped);
    });
  }

  throw new Error('Database not initialized');
}

export async function closeDatabase(): Promise<void> {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  dbMode = null;
}
