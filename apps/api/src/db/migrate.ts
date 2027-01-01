import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Db } from './db.js';
import { createDb } from './db.js';
import { loadConfig } from '../config/env.js';

/**
 * Forward-only SQL migration runner.
 *
 * Migration files live in /database/migrations and are named NNNN_description.sql.
 * Each applied migration is recorded in schema_migrations with a checksum.
 * An applied migration must never be edited. Add a new migration instead.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = path.resolve(here, '../../../../database/migrations');

const FILE_PATTERN = /^(\d{4})_[a-z0-9_]+\.sql$/;

interface AppliedRow {
  version: string;
  name: string;
  checksum: string;
}

function checksumOf(sql: string): string {
  return createHash('sha256').update(sql, 'utf8').digest('hex');
}

async function ensureMigrationsTable(db: Db): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      name text NOT NULL,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

export async function migrate(db: Db, migrationsDir: string = MIGRATIONS_DIR): Promise<string[]> {
  await ensureMigrationsTable(db);

  const entries = (await fs.readdir(migrationsDir)).filter((name) => FILE_PATTERN.test(name)).sort();

  const appliedResult = await db.query<AppliedRow>('SELECT version, name, checksum FROM schema_migrations');
  const appliedByVersion = new Map(appliedResult.rows.map((row) => [row.version, row]));

  for (const fileName of entries) {
    const match = FILE_PATTERN.exec(fileName);
    const version = match?.[1];
    if (!version) continue;
    const applied = appliedByVersion.get(version);
    const sql = await fs.readFile(path.join(migrationsDir, fileName), 'utf8');
    const checksum = checksumOf(sql);
    if (applied) {
      if (applied.checksum !== checksum) {
        throw new Error(
          `Migration ${fileName} changed after it was applied. Add a new migration instead of editing an old one.`,
        );
      }
      continue;
    }

    const appliedInside = await db.transaction(async (tx) => {
      const existing = await tx.query<{ version: string }>('SELECT version FROM schema_migrations WHERE version = $1', [
        version,
      ]);
      if (existing.rows.length > 0) return false;
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)', [
        version,
        fileName,
        checksum,
      ]);
      return true;
    });

    if (appliedInside) {
      // Fresh list for the next loop is not needed: each version is checked before running.
      appliedByVersion.set(version, { version, name: fileName, checksum });
    }
  }

  const finalResult = await db.query<AppliedRow>('SELECT version, name, checksum, applied_at FROM schema_migrations ORDER BY version');
  return finalResult.rows.map((row) => row.version);
}

async function main(): Promise<void> {
  const config = loadConfig();
  const db = await createDb(config.databaseUrl);
  try {
    const applied = await migrate(db);
    console.log(`Migrations applied. Current versions: ${applied.length ? applied.join(', ') : 'none'}`);
  } finally {
    await db.close();
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main().catch((error: unknown) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
