import type { Bank } from '@campus-wallet/contracts';
import type { Db } from '../../db/db.js';

/** Bank list and mock account directory (no real bank call yet). */

export interface BankRow {
  code: string;
  name: string;
}

/** Test account directory, the same accounts the mobile mock uses. */
export const TEST_ACCOUNT_DIRECTORY: Record<string, string> = {
  '058:0123456789': 'Amina Bello',
  '033:0011223344': 'Tunde Ade',
  '044:0099887766': 'Ngozi Eze',
};

export async function listBanks(db: Db): Promise<Bank[]> {
  const result = await db.query<BankRow>('SELECT code, name FROM banks ORDER BY name');
  return result.rows.map((row) => ({ code: row.code, name: row.name }));
}

export async function findBankName(db: Db, code: string): Promise<string | undefined> {
  const result = await db.query<BankRow>('SELECT code, name FROM banks WHERE code = $1', [code]);
  return result.rows[0]?.name;
}
