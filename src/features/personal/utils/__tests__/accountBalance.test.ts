/**
 * Account Balance Utility Tests
 *
 * Tests for computeAccountBalance and computeAvailableCredit.
 *
 * The mock transaction data stores the account **name** in
 * `Transaction.account` (e.g. 'HDFC Savings'), so recomputation matches
 * transactions to accounts by case-insensitive name.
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
  overrides: Partial<Transaction> & { type: 'income' | 'expense'; amount: number; account: string }
): Transaction => ({
  id: 'txn_1',
  description: 'test',
  category: 'food',
  date: '2026-02-10',
  ...overrides,
});

describe('computeAccountBalance', () => {
  it('returns the opening balance when no transactions match', () => {
    const account = makeAccount({ balance: 156420.5 });
    const result = computeAccountBalance(account, [
      makeTxn({ type: 'expense', amount: 500, account: 'Other Account' }),
    ]);
    expect(result).toBe(156420.5);
  });

  it('adds income and subtracts expenses for matching account (by name)', () => {
    const account = makeAccount({ balance: 1000 });
    const txns = [
      makeTxn({ id: 'i1', type: 'income', amount: 200, account: 'HDFC Savings' }),
      makeTxn({ id: 'e1', type: 'expense', amount: 50, account: 'HDFC Savings' }),
      // Non-matching: different account name
      makeTxn({ id: 'e2', type: 'expense', amount: 999, account: 'ICICI Credit' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(1150);
  });

  it('matches account names case-insensitively and with surrounding whitespace', () => {
    const account = makeAccount({ name: 'Apple Card' });
    const txns = [
      makeTxn({ id: 'e1', type: 'expense', amount: 100, account: 'apple card' }),
      makeTxn({ id: 'e2', type: 'expense', amount: 25, account: '  APPLE CARD  ' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(875);
  });

  it('rounds fractional balances to 2 decimal places', () => {
    const account = makeAccount({ balance: 100.1 });
    const txns = [
      makeTxn({ type: 'income', amount: 33.33, account: 'HDFC Savings' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBeCloseTo(133.43, 2);
  });

  it('handles credit accounts (negative balance grows with expenses)', () => {
    const account = makeAccount({ type: 'credit', balance: 0 });
    const txns = [
      makeTxn({ id: 'e1', type: 'expense', amount: 500, account: 'HDFC Savings' }),
      makeTxn({ id: 'e2', type: 'expense', amount: 745.32, account: 'HDFC Savings' }),
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(-1245.32);
  });

  it('does not treat empty/undefined account names as matching', () => {
    const account = makeAccount({ name: 'Cash' });
    const txns = [
      { ...makeTxn({ type: 'expense', amount: 50, account: '' }) },
      { ...makeTxn({ type: 'expense', amount: 60, account: undefined as unknown as string }) },
    ];
    const result = computeAccountBalance(account, txns);
    expect(result).toBe(1000);
  });
});

describe('computeAvailableCredit', () => {
  it('returns null when creditLimit is absent (mock-only field)', () => {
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