import {
  backupFileName,
  buildBackupPayload,
  parseBackupJson,
  serializeBackup,
  summarizeBackup,
  validateBackup,
} from '../backup/format';
import { planRestore, toRestoreRpcPayload } from '../backup/restore';
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupPayload } from '../types';
import {
  ACC_BANK,
  ACC_CASH,
  CAT_FOOD,
  PERSON_RAVI,
  SYS_SALARY,
  TRANSFER_ID,
  makeSnapshot,
} from './fixtures';

const SETTINGS = { currency: 'INR', theme: 'dark', language: 'hi' };
const NOW = new Date(2026, 9, 18, 14, 5); // 18 Oct 2026, local

function makePayload(): BackupPayload {
  return buildBackupPayload(makeSnapshot(), SETTINGS, { now: NOW, appVersion: '1.0.0' });
}

/** Deep clone as plain JSON (what a file round trip gives back). */
function asJson(value: unknown): any {
  return JSON.parse(JSON.stringify(value));
}

describe('backupFileName', () => {
  it('uses the local calendar date', () => {
    expect(backupFileName(NOW)).toBe('munsi-backup-2026-10-18.json');
  });
});

describe('buildBackupPayload', () => {
  it('wraps the snapshot with format, version, timestamps and settings', () => {
    const payload = makePayload();
    expect(payload.format).toBe(BACKUP_FORMAT);
    expect(payload.version).toBe(BACKUP_VERSION);
    expect(payload.exportedAt).toBe(NOW.toISOString());
    expect(payload.appVersion).toBe('1.0.0');
    expect(payload.data.settings).toEqual(SETTINGS);
    expect(payload.data.transactions).toHaveLength(5);
  });

  it('never carries a user_id, even if the rows had one', () => {
    const snapshot = makeSnapshot();
    (snapshot.accounts[0] as any).user_id = 'someone-else';
    const payload = buildBackupPayload(snapshot, SETTINGS, { now: NOW, appVersion: null });
    expect(JSON.stringify(payload)).not.toContain('user_id');
  });
});

describe('validateBackup', () => {
  it('accepts its own output after a JSON round trip', () => {
    const result = parseBackupJson(serializeBackup(makePayload()));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload).toEqual(asJson(makePayload()));
  });

  it('rejects text that is not JSON', () => {
    expect(parseBackupJson('{not json')).toEqual({ ok: false, error: { code: 'notJson' } });
  });

  it('rejects other JSON files', () => {
    const result = validateBackup({ hello: 'world' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('notMunsiBackup');
  });

  it('rejects unknown versions', () => {
    const file = asJson(makePayload());
    file.version = 2;
    const result = validateBackup(file);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('unsupportedVersion');
  });

  it('rejects a bad amount with the row path', () => {
    const file = asJson(makePayload());
    file.data.transactions[1].amount = -5;
    const result = validateBackup(file);
    expect(result).toEqual({
      ok: false,
      error: { code: 'invalidShape', detail: 'transactions[1].amount' },
    });
  });

  it('rejects a missing table', () => {
    const file = asJson(makePayload());
    delete file.data.people;
    const result = validateBackup(file);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toEqual({ code: 'invalidShape', detail: 'people' });
  });

  it('rejects non-uuid ids and bad enums', () => {
    const a = asJson(makePayload());
    a.data.accounts[0].id = '1';
    expect(validateBackup(a)).toMatchObject({ ok: false, error: { detail: 'accounts[0].id' } });

    const b = asJson(makePayload());
    b.data.transactions[0].type = 'refund';
    expect(validateBackup(b)).toMatchObject({ ok: false, error: { detail: 'transactions[0].type' } });
  });

  it('rejects duplicate ids', () => {
    const file = asJson(makePayload());
    file.data.accounts[1].id = file.data.accounts[0].id;
    const result = validateBackup(file);
    expect(result).toMatchObject({ ok: false, error: { code: 'duplicateId', detail: 'accounts[1].id' } });
  });

  it('rejects references to accounts, people or businesses missing from the file', () => {
    const file = asJson(makePayload());
    file.data.peopleTransactions[0].person_id = ACC_CASH;
    expect(validateBackup(file)).toMatchObject({
      ok: false,
      error: { code: 'brokenReference', detail: 'peopleTransactions[0].person_id' },
    });
  });

  it('keeps references to system categories that are not in the file', () => {
    const result = validateBackup(asJson(makePayload()));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.data.transactions[1].category_id).toBe(SYS_SALARY);
  });

  it('drops unknown columns and user_id instead of passing them on', () => {
    const file = asJson(makePayload());
    file.data.accounts[0].user_id = 'attacker';
    file.data.accounts[0].is_admin = true;
    const result = validateBackup(file);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.data.accounts[0]).not.toHaveProperty('user_id');
      expect(result.payload.data.accounts[0]).not.toHaveProperty('is_admin');
    }
  });

  it('fills optional nullable columns that an older file left out', () => {
    const file = asJson(makePayload());
    delete file.data.people[0].phone;
    delete file.data.accounts[0].credit_limit;
    const result = validateBackup(file);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.data.people[0].phone).toBeNull();
      expect(result.payload.data.accounts[0].credit_limit).toBeNull();
    }
  });

  it('treats settings as optional', () => {
    const file = asJson(makePayload());
    delete file.data.settings;
    const result = validateBackup(file);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.data.settings).toEqual({ currency: null, theme: null, language: null });
    }
  });
});

describe('summarizeBackup', () => {
  it('counts rows per table', () => {
    expect(summarizeBackup(makePayload())).toEqual({
      accounts: 2,
      categories: 2,
      transactions: 5,
      people: 1,
      peopleTransactions: 2,
      businesses: 1,
      businessTransactions: 3,
    });
  });
});

describe('planRestore', () => {
  it('splits each table into new rows and rows that will be overwritten', () => {
    const plan = planRestore(makePayload(), {
      accounts: new Set([ACC_CASH]),
      categories: new Set(),
      transactions: new Set(),
      people: new Set([PERSON_RAVI]),
      peopleTransactions: new Set(),
      businesses: new Set(),
      businessTransactions: new Set(),
    });
    expect(plan.accounts).toEqual({ total: 2, create: 1, update: 1 });
    expect(plan.people).toEqual({ total: 1, create: 0, update: 1 });
    expect(plan.transactions).toEqual({ total: 5, create: 5, update: 0 });
  });
});

describe('toRestoreRpcPayload (backup → validate → restore mapping)', () => {
  it('keeps ids and references, drops trigger-maintained totals', () => {
    const validated = validateBackup(asJson(makePayload()));
    if (!validated.ok) throw new Error('fixture should validate');
    const rpc = toRestoreRpcPayload(validated.payload);

    expect(rpc.version).toBe(BACKUP_VERSION);
    expect(rpc.accounts.map((a) => a.id)).toEqual([ACC_CASH, ACC_BANK]);
    // Opening balance is real data and must survive.
    expect(rpc.accounts[0].balance).toBe(1000);
    // people.balance is recomputed by the ledger trigger.
    expect(rpc.people[0]).not.toHaveProperty('balance');
    expect(rpc.people[0].interest_rate).toBe(2);

    const legs = rpc.transactions.filter((t) => t.type === 'transfer');
    expect(legs.map((t) => t.metadata)).toEqual([
      { transfer_id: TRANSFER_ID, transfer_direction: 'out' },
      { transfer_id: TRANSFER_ID, transfer_direction: 'in' },
    ]);
    expect(rpc.transactions[0].category_id).not.toBeNull();
    expect(rpc.transactions[1].category_id).toBe(SYS_SALARY);
    expect(rpc.categories.find((c) => c.parent_id === CAT_FOOD)?.name).toBe('Chai');
    expect(JSON.stringify(rpc)).not.toContain('user_id');
  });

  it('orders parent categories before their children', () => {
    const payload = makePayload();
    payload.data.categories.reverse();
    const rpc = toRestoreRpcPayload(payload);
    expect(rpc.categories.map((c) => c.id)[0]).toBe(CAT_FOOD);
  });
});
