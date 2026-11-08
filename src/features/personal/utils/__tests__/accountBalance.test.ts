/**
 * Account Balance Utility Tests
 *
 * Tests for computeAccountBalance and computeAvailableCredit.
 *
 * Transactions belong to an account through `accountId` (the
 * `transactions.account_id` FK). The display name in `account` is never
 * used for matching.
 */

import type { Account } from '@/types';
import type { Transaction } from '@/features/personal/types';
import { computeAccountBalance, computeAvailableCredit } from '../index';

const makeAccount = (overrides: Partial<Account>): Account => ({
  id: 'acc-001',
  name: 'HDFC Savings',
  type: 'bank',
  balance: 1000, // opening balance
  ...overrides,
});

const makeTxn = (
  overrides: Partial<Transaction> & { type: Transaction['type']; amount: number; accountId: string }
): Transaction => ({
  id: 'txn_1',
  description: 'test',
  category: 'food',
  account: '',
  date: '2026-02-10',
  ...overrides,
});

describe('computeAccountBalance', () => {
  it('returns the opening balance when no transactions match', () => {
    const account = makeAccount({ balance: 156420.5 });
    const result = computeAccountBalance(account, [
      makeTxn({ type: 'expense', amount: 500, accountId: 'acc-999' }),
    ]);
    expect(result).toBe(156420.5);
  });

  it('adds income and subtracts expenses for the matching account id', () => {
    const account = makeAccount({ balance: 1000 });
    const txns = [
      makeTxn({ id: 'i1', type: 'income', amount: 200, accountId: 'acc-001' }),
      makeTxn({ id: 'e1', type: 'expense', amount: 50, accountId: 'acc-001' }),
      makeTxn({ id: 'e2', type: 'expense', amount: 999, accountId: 'acc-002' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(1150);
  });

  it('matches by id, not by display name', () => {
    // Two accounts can share a name; a rename must not orphan history.
    const account = makeAccount({ id: 'acc-001', name: 'Wallet' });
    const txns = [
      makeTxn({ id: 'e1', type: 'expense', amount: 100, accountId: 'acc-001', account: 'Old name' }),
      makeTxn({ id: 'e2', type: 'expense', amount: 25, accountId: 'acc-002', account: 'Wallet' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(900);
  });

  it('moves money between accounts with transfer legs', () => {
    const account = makeAccount({ balance: 0 });
    const txns = [
      makeTxn({ id: 't-out', type: 'transfer', transferDirection: 'out', amount: 500, accountId: 'acc-001' }),
      makeTxn({ id: 't-in', type: 'transfer', transferDirection: 'in', amount: 200, accountId: 'acc-001' }),
    ];
    expect(computeAccountBalance(account, txns)).toBe(-300);
  });

  it('rounds fractional balances to 2 decimal places', () => {
    const account = makeAccount({ balance: 100.1 });
    const txns = [
      makeTxn({ type: 'income', amount: 33.33, accountId: 'acc-001' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBeCloseTo(133.43, 2);
  });

  it('handles credit accounts (negative balance grows with expenses)', () => {
    const account = makeAccount({ type: 'credit', balance: 0 });
    const txns = [
      makeTxn({ id: 'e1', type: 'expense', amount: 500, accountId: 'acc-001' }),
      makeTxn({ id: 'e2', type: 'expense', amount: 745.32, accountId: 'acc-001' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(-1245.32);
  });

  it('does not treat a missing account id as matching', () => {
    const account = makeAccount({});
    const txns = [
      makeTxn({ type: 'expense', amount: 50, accountId: '' }),
      makeTxn({ type: 'expense', amount: 60, accountId: undefined as unknown as string }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(1000);
  });
});

describe('computeAvailableCredit', () => {
  it('returns null when creditLimit is absent', () => {
    const account = makeAccount({ type: 'credit', creditLimit: undefined });
    expect(computeAvailableCredit(account, -100)).toBeNull();
  });

  it('computes creditLimit − balance for a credit account', () => {
    const account = makeAccount({ type: 'credit', creditLimit: 5000 });
    // balance -1245.32 → available 3754.68
    expect(computeAvailableCredit(account, -1245.32)).toBeCloseTo(3754.68, 2);
  });

  it('rounds to 2 decimal places', () => {
    const account = makeAccount({ type: 'credit', creditLimit: 5000 });
    expect(computeAvailableCredit(account, -1234.567)).toBeCloseTo(3765.43, 2);
  });
});