import type { BackupSnapshot, CategoryRef } from '../types';

export const ACC_CASH = '11111111-1111-4111-8111-111111111111';
export const ACC_BANK = '22222222-2222-4222-8222-222222222222';
export const CAT_FOOD = '33333333-3333-4333-8333-333333333333';
export const CAT_FOOD_CHAI = '44444444-4444-4444-8444-444444444444';
/** A system category (not in the backup, referenced by id only). */
export const SYS_SALARY = '00000000-0000-4000-8000-000000000311';
export const SYS_INCOME = '00000000-0000-4000-8000-000000000301';
export const PERSON_RAVI = '55555555-5555-4555-8555-555555555555';
export const BIZ_KILN = '66666666-6666-4666-8666-666666666666';
export const TRANSFER_ID = '77777777-7777-4777-8777-777777777777';

const uuid = (n: number): string => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

export function makeSnapshot(): BackupSnapshot {
  return {
    accounts: [
      {
        id: ACC_CASH,
        name: 'Cash',
        type: 'cash',
        balance: 1000,
        currency: 'INR',
        color: null,
        is_active: true,
        credit_limit: null,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: ACC_BANK,
        name: 'HDFC Bank',
        type: 'bank',
        balance: 5000,
        currency: 'INR',
        color: '#7aa2f7',
        is_active: true,
        credit_limit: null,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    categories: [
      {
        id: CAT_FOOD,
        name: 'Food',
        type: 'expense',
        icon: 'utensils',
        color: '#f7768e',
        parent_id: null,
        position: 0,
        deleted_at: null,
        created_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: CAT_FOOD_CHAI,
        name: 'Chai',
        type: 'expense',
        icon: 'coffee',
        color: null,
        parent_id: CAT_FOOD,
        position: 1,
        deleted_at: null,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    transactions: [
      {
        id: uuid(1),
        account_id: ACC_CASH,
        category_id: CAT_FOOD_CHAI,
        type: 'expense',
        amount: 20,
        currency: 'USD',
        description: 'Morning chai',
        payee: null,
        notes: null,
        status: 'posted',
        occurred_at: '2026-10-02T03:30:00.000Z',
        metadata: {},
        created_at: '2026-10-02T03:30:00.000Z',
      },
      {
        id: uuid(2),
        account_id: ACC_BANK,
        category_id: SYS_SALARY,
        type: 'income',
        amount: 50000,
        currency: 'USD',
        description: 'October salary',
        payee: null,
        notes: null,
        status: 'posted',
        occurred_at: '2026-10-01T06:00:00.000Z',
        metadata: {},
        created_at: '2026-10-01T06:00:00.000Z',
      },
      {
        id: uuid(3),
        account_id: ACC_BANK,
        category_id: null,
        type: 'transfer',
        amount: 2000,
        currency: 'USD',
        description: 'ATM',
        payee: null,
        notes: null,
        status: 'posted',
        occurred_at: '2026-10-05T10:00:00.000Z',
        metadata: { transfer_id: TRANSFER_ID, transfer_direction: 'out' },
        created_at: '2026-10-05T10:00:00.000Z',
      },
      {
        id: uuid(4),
        account_id: ACC_CASH,
        category_id: null,
        type: 'transfer',
        amount: 2000,
        currency: 'USD',
        description: 'ATM',
        payee: null,
        notes: null,
        status: 'posted',
        occurred_at: '2026-10-05T10:00:00.000Z',
        metadata: { transfer_id: TRANSFER_ID, transfer_direction: 'in' },
        created_at: '2026-10-05T10:00:00.000Z',
      },
      {
        id: uuid(5),
        account_id: ACC_CASH,
        category_id: CAT_FOOD,
        type: 'expense',
        amount: 450.5,
        currency: 'USD',
        description: 'Dinner',
        payee: null,
        notes: null,
        status: 'posted',
        occurred_at: '2026-09-28T15:00:00.000Z',
        metadata: {},
        created_at: '2026-09-28T15:00:00.000Z',
      },
    ],
    people: [
      {
        id: PERSON_RAVI,
        name: 'Ravi',
        note: null,
        phone: '+919999999999',
        interest_rate: 2,
        balance: -300,
        created_at: '2026-02-01T00:00:00.000Z',
      },
    ],
    peopleTransactions: [
      {
        id: uuid(10),
        person_id: PERSON_RAVI,
        type: 'debit',
        amount: 500,
        description: 'Lent',
        category: 'principal',
        occurred_at: '2026-09-01T00:00:00.000Z',
        created_at: '2026-09-01T00:00:00.000Z',
      },
      {
        id: uuid(11),
        person_id: PERSON_RAVI,
        type: 'credit',
        amount: 200,
        description: 'Paid back',
        category: null,
        occurred_at: '2026-10-03T00:00:00.000Z',
        created_at: '2026-10-03T00:00:00.000Z',
      },
    ],
    businesses: [
      {
        id: BIZ_KILN,
        name: 'Kiln',
        type: 'business',
        description: null,
        is_active: true,
        created_at: '2026-03-01T00:00:00.000Z',
      },
    ],
    businessTransactions: [
      {
        id: uuid(20),
        business_id: BIZ_KILN,
        category_id: null,
        type: 'income',
        amount: 12000,
        description: 'Bricks sold',
        notes: null,
        occurred_at: '2026-10-04T00:00:00.000Z',
        created_at: '2026-10-04T00:00:00.000Z',
      },
      {
        id: uuid(21),
        business_id: BIZ_KILN,
        category_id: null,
        type: 'expense',
        amount: 3000,
        description: 'Coal',
        notes: 'two loads',
        occurred_at: '2026-10-06T00:00:00.000Z',
        created_at: '2026-10-06T00:00:00.000Z',
      },
      {
        id: uuid(22),
        business_id: BIZ_KILN,
        category_id: null,
        type: 'income',
        amount: 8000,
        description: 'Bricks sold',
        notes: null,
        occurred_at: '2026-09-15T00:00:00.000Z',
        created_at: '2026-09-15T00:00:00.000Z',
      },
    ],
  };
}

/** Every category the user can see: their own plus system defaults. */
export function makeCategoryRefs(): CategoryRef[] {
  return [
    { id: CAT_FOOD, name: 'Food', type: 'expense', parent_id: null, is_system: false, deleted_at: null },
    { id: CAT_FOOD_CHAI, name: 'Chai', type: 'expense', parent_id: CAT_FOOD, is_system: false, deleted_at: null },
    { id: SYS_INCOME, name: 'Income', type: 'income', parent_id: null, is_system: true, deleted_at: null },
    { id: SYS_SALARY, name: 'Salary', type: 'income', parent_id: SYS_INCOME, is_system: true, deleted_at: null },
  ];
}
