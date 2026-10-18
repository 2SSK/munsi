/**
 * computeNetByPerson: aggregate every ledger row the user has (one query,
 * person_id/type/amount only) into a per-person net balance in the app
 * convention (positive = they owe you). Independent of people.balance, which
 * the live trigger leaves stale until migration 014 runs.
 */
import { computeNetByPerson, computeNetBalance } from '../index';

describe('computeNetByPerson', () => {
  it('should return an empty map for no rows', () => {
    expect(computeNetByPerson([])).toEqual({});
  });

  it('should net debits (+) against credits (-) per person', () => {
    const net = computeNetByPerson([
      { personId: 'a', type: 'debit', amount: 100 },
      { personId: 'a', type: 'credit', amount: 5 },
      { personId: 'b', type: 'credit', amount: 40 },
    ]);
    expect(net).toEqual({ a: 95, b: -40 });
  });

  it('should report a person whose entries cancel out as 0 (settled)', () => {
    const net = computeNetByPerson([
      { personId: 'a', type: 'debit', amount: 50 },
      { personId: 'a', type: 'credit', amount: 50 },
    ]);
    expect(net.a).toBe(0);
    expect(Object.is(net.a, -0)).toBe(false);
  });

  it('should round away floating-point drift like computeNetBalance', () => {
    const rows = [
      { personId: 'a', type: 'debit' as const, amount: 0.1 },
      { personId: 'a', type: 'debit' as const, amount: 0.2 },
    ];
    expect(computeNetByPerson(rows).a).toBe(0.3);
    expect(computeNetByPerson(rows).a).toBe(computeNetBalance(rows));
  });
});
