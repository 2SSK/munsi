/**
 * Person balance convention.
 *
 * App convention: `Person.balance > 0` means THEY OWE YOU.
 *   debit  = you gave them money  → they owe you more  (+amount)
 *   credit = they gave you money  → they owe you less  (-amount)
 *
 * The DB trigger (sync_person_balance, 001) stores the opposite sign
 * (SUM(credit) - SUM(debit)); the service layer negates it on read.
 */
import type { PersonTransaction } from '@/types';
import {
  personTransactionDelta,
  computeNetBalance,
  calculatePersonStats,
} from '../index';

function txn(
  id: string,
  type: 'credit' | 'debit',
  amount: number,
  date = '2026-02-10',
  category?: 'principal' | 'interest'
): PersonTransaction {
  return { id, personId: 'p1', description: id, amount, type, date, category };
}

describe('person balance convention', () => {
  describe('personTransactionDelta', () => {
    it('should count money you sent (debit) as owed to you', () => {
      expect(personTransactionDelta(txn('a', 'debit', 100))).toBe(100);
    });

    it('should count money you received (credit) against what they owe', () => {
      expect(personTransactionDelta(txn('a', 'credit', 5))).toBe(-5);
    });
  });

  describe('computeNetBalance', () => {
    it('should say they owe you 95 after you send 100 and receive 5', () => {
      // The reported bug: "Payment received +5" and "Gift -100" showed ₹0.00.
      const ledger = [txn('received', 'credit', 5), txn('gift', 'debit', 100)];
      expect(computeNetBalance(ledger)).toBe(95);
    });

    it('should be negative when you received more than you sent', () => {
      expect(computeNetBalance([txn('loan', 'credit', 1000), txn('repay', 'debit', 400)])).toBe(-600);
    });

    it('should treat interest entries like any other movement', () => {
      expect(
        computeNetBalance([txn('lent', 'debit', 500), txn('int', 'debit', 10, '2026-02-11', 'interest')])
      ).toBe(510);
    });

    it('should be 0 for an empty ledger', () => {
      expect(computeNetBalance([])).toBe(0);
    });

    it('should round to 2 decimals to avoid float drift', () => {
      expect(computeNetBalance([txn('a', 'debit', 0.1), txn('b', 'debit', 0.2)])).toBe(0.3);
    });

    it('should only include entries on or before the as-of date', () => {
      const ledger = [txn('a', 'debit', 100, '2026-02-01'), txn('b', 'credit', 30, '2026-02-15')];
      expect(computeNetBalance(ledger, '2026-02-10')).toBe(100);
      expect(computeNetBalance(ledger, '2026-02-15')).toBe(70);
    });
  });

  describe('calculatePersonStats', () => {
    it('should report the balance with the they-owe-you sign', () => {
      const stats = calculatePersonStats([txn('received', 'credit', 5), txn('gift', 'debit', 100)]);
      expect(stats.balance).toBe(95);
      expect(stats.totalCredited).toBe(5);
      expect(stats.totalDebited).toBe(100);
    });
  });
});
