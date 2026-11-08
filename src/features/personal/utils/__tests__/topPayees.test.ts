import { getTopPayees } from '../index';
import type { Transaction } from '@/types';

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 't',
    description: 'Unknown',
    amount: 0,
    type: 'expense',
    category: 'food',
    accountId: 'cash', account: 'Cash',
    date: '2026-02-15',
    ...overrides,
  };
}

describe('getTopPayees', () => {
  it('returns an empty array for no transactions', () => {
    expect(getTopPayees([])).toEqual([]);
  });

  it('ignores income transactions', () => {
    const txns = [makeTx({ type: 'income', description: 'Salary', amount: 5000 })];
    expect(getTopPayees(txns)).toEqual([]);
  });

  it('groups expenses by description and sorts by amount descending', () => {
    const txns = [
      makeTx({ description: 'Whole Foods Market', amount: 89.42 }),
      makeTx({ description: 'Netflix', amount: 15.99 }),
      makeTx({ description: 'Whole Foods Market', amount: 200.5 }),
    ];
    expect(getTopPayees(txns)).toEqual([
      { payee: 'Whole Foods Market', amount: 289.92, count: 2 },
      { payee: 'Netflix', amount: 15.99, count: 1 },
    ]);
  });

  it('trims description whitespace and maps empty descriptions to Unknown', () => {
    const txns = [
      makeTx({ description: '   Cafe   ', amount: 12.0 }),
      makeTx({ description: '', amount: 5.0 }),
      makeTx({ description: '   ', amount: 3.0 }),
    ];
    expect(getTopPayees(txns)).toEqual([
      { payee: 'Cafe', amount: 12.0, count: 1 },
      { payee: 'Unknown', amount: 8.0, count: 2 },
    ]);
  });

  it('respects the limit', () => {
    const txns = [
      makeTx({ description: 'A', amount: 10 }),
      makeTx({ description: 'B', amount: 20 }),
      makeTx({ description: 'C', amount: 30 }),
    ];
    expect(getTopPayees(txns, 2)).toHaveLength(2);
    expect(getTopPayees(txns, 2)[0].payee).toBe('C');
  });
});