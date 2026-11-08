/**
 * Restore planning + the payload sent to the `restore_backup` RPC
 * (supabase/migrations/015_restore_backup.sql).
 *
 * Strategy: MERGE by id. Every row is upserted as the signed-in user (the RPC
 * uses auth.uid(); nothing in the file says who owns a row), ids are kept so
 * account/category/person/business references and transfer pairs stay valid,
 * and rows that exist only on the server are left alone. The RPC runs in one
 * transaction, so a failure leaves the current data untouched.
 *
 * @module features/backup/backup/restore
 */

import {
  BACKUP_TABLES,
  BACKUP_VERSION,
  type BackupAccount,
  type BackupBusiness,
  type BackupBusinessTransaction,
  type BackupCategory,
  type BackupPayload,
  type BackupPerson,
  type BackupPersonTransaction,
  type BackupTable,
  type BackupTransaction,
} from '../types';

export interface TablePlan {
  total: number;
  /** Ids not on the server yet: inserted. */
  create: number;
  /** Ids already on the server: overwritten with the file's values. */
  update: number;
}

export type RestorePlan = Record<BackupTable, TablePlan>;

export type ExistingIds = Record<BackupTable, Set<string>>;

/** Staged preview: what the restore will do to each table. */
export function planRestore(payload: BackupPayload, existing: ExistingIds): RestorePlan {
  const plan = {} as RestorePlan;
  for (const table of BACKUP_TABLES) {
    const rows = payload.data[table] as { id: string }[];
    const update = rows.filter((row) => existing[table].has(row.id)).length;
    plan[table] = { total: rows.length, create: rows.length - update, update };
  }
  return plan;
}

/** Rows as the RPC writes them; trigger-maintained totals are omitted. */
export interface RestoreRpcPayload {
  version: typeof BACKUP_VERSION;
  accounts: BackupAccount[];
  categories: BackupCategory[];
  transactions: BackupTransaction[];
  people: Omit<BackupPerson, 'balance'>[];
  peopleTransactions: BackupPersonTransaction[];
  businesses: BackupBusiness[];
  businessTransactions: BackupBusinessTransaction[];
}

/**
 * Parents before children, so a category's parent row exists (or is a
 * system category) by the time the child is written. Cycles fall back to
 * file order.
 */
function orderCategories(categories: BackupCategory[]): BackupCategory[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const depth = (category: BackupCategory): number => {
    let d = 0;
    let parent = category.parent_id ? byId.get(category.parent_id) : undefined;
    const seen = new Set<string>([category.id]);
    while (parent && !seen.has(parent.id)) {
      seen.add(parent.id);
      d += 1;
      parent = parent.parent_id ? byId.get(parent.parent_id) : undefined;
    }
    return d;
  };
  return categories
    .map((category, index) => ({ category, index, depth: depth(category) }))
    .sort((a, b) => a.depth - b.depth || a.index - b.index)
    .map((entry) => entry.category);
}

/** Map a validated payload onto the RPC argument. */
export function toRestoreRpcPayload(payload: BackupPayload): RestoreRpcPayload {
  const { data } = payload;
  return {
    version: BACKUP_VERSION,
    accounts: data.accounts.map((a) => ({ ...a })),
    categories: orderCategories(data.categories).map((c) => ({ ...c })),
    transactions: data.transactions.map((t) => ({ ...t, metadata: { ...t.metadata } })),
    people: data.people.map(({ balance: _balance, ...person }) => person),
    peopleTransactions: data.peopleTransactions.map((p) => ({ ...p })),
    businesses: data.businesses.map((b) => ({ ...b })),
    businessTransactions: data.businessTransactions.map((b) => ({ ...b })),
  };
}
