import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

/**
 * Small database interface used by the API modules.
 *
 * Production and staging use PostgreSQL through `pg` (DATABASE_URL=postgres://...).
 * Local development and tests can use PGlite (DATABASE_URL=pglite://memory or
 * pglite://./.data/pglite), which is PostgreSQL compiled to WebAssembly. Both run the
 * same SQL migrations from /database/migrations.
 */

export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
  /** Runs one or more SQL statements without parameters (used by migrations). */
  exec(sql: string): Promise<void>;
  /** Runs fn inside a transaction. Commits on success, rolls back on error. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function createPgDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (error) => {
    // Do not crash on an idle client error. The message has no secrets.
    console.error('PostgreSQL pool error:', error.message);
  });

  const wrap = (client: pg.Pool | pg.PoolClient): Db => ({
    async query<T>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      const result = await client.query(text, params);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? result.rows.length };
    },
    async exec(sql: string): Promise<void> {
      await client.query(sql);
    },
    // Nested calls reuse the same client and stay in the outer transaction.
    transaction: <T>(fn: (tx: Db) => Promise<T>): Promise<T> => fn(wrap(client)),
    async close(): Promise<void> {
      // The pool is closed by the outer database handle only.
    },
  });

  const base = wrap(pool);
  return {
    query: base.query,
    exec: base.exec,
    async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrap(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // The original error is more useful than a rollback error.
        }
        throw error;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

type PgliteQueryable = Pick<PGlite, 'query' | 'exec'>;

function createPgliteDb(dataDir: string): Db {
  const client = new PGlite(dataDir);

  const wrap = (tx: PgliteQueryable): Db => ({
    async query<T>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      const result = await tx.query<T>(text, params as never[] | undefined);
      return {
        rows: result.rows,
        rowCount: result.affectedRows ?? result.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await tx.exec(sql);
    },
    transaction: <T>(fn: (tx: Db) => Promise<T>): Promise<T> => fn(wrap(tx)),
    async close(): Promise<void> {
      // The database is closed by the outer handle only.
    },
  });

  const base = wrap(client);
  return {
    query: base.query,
    exec: base.exec,
    transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
      return client.transaction((tx) => fn(wrap(tx as unknown as PgliteQueryable)));
    },
    async close(): Promise<void> {
      await client.close();
    },
  };
}

export async function createDb(databaseUrl: string): Promise<Db> {
  if (databaseUrl.startsWith('pglite://')) {
    const target = databaseUrl.slice('pglite://'.length);
    if (!target || target === 'memory') return createPgliteDb('memory://');
    const dataDir = path.resolve(target);
    fs.mkdirSync(dataDir, { recursive: true });
    return createPgliteDb(dataDir);
  }
  if (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')) {
    return createPgDb(databaseUrl);
  }
  throw new Error('DATABASE_URL must start with postgres://, postgresql:// or pglite://');
}
