/**
 * Tests for the DB-row -> entity mappers exported by the API services.
 *
 * The services import the Supabase client at module load, so the client is
 * mocked (top-level) even though these tests only exercise pure mapping.
 */
import { toTransaction } from '../transactionService';
import { toAccount } from '../accountService';
import { toCategory } from '../categoryService';
import { toPerson, toPersonTransaction } from '../peopleService';
import { toBusiness, toBusinessTransaction } from '../businessService';
import { toUser } from '../userService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {},
}));

describe('toTransaction', () => {
  const base = {
    id: 'tx-1',
    description: 'BigBasket Grocery',
    amount: 3847.5,
    type: 'expense',
    category_id: 'cat-1',
    account_id: 'acc-1',
    occurred_at: '2026-02-03T10:00:00+00:00',
    categories: { name: 'Groceries' },
    accounts: { name: 'ICICI Credit' },
  };

  it('maps transfer legs to transfers with direction and pair id', () => {
    const out = toTransaction({
      ...base,
      type: 'transfer',
      category_id: null,
      categories: null,
      metadata: { transfer_id: 'pair-1', transfer_direction: 'out' },
    });
    expect(out.type).toBe('transfer');
    expect(out.transferDirection).toBe('out');
    expect(out.transferId).toBe('pair-1');
    expect(out.category).toBe('');
  });

  it('maps income rows to income', () => {
    const t = toTransaction({ ...base, type: 'income' });
    expect(t.type).toBe('income');
    expect(t.amount).toBe(3847.5);
    // category/accountId carry the FKs; account is the joined display name.
    expect(t.category).toBe('cat-1');
    expect(t.accountId).toBe('acc-1');
    expect(t.account).toBe('ICICI Credit');
    expect(t.date).toBe('2026-02-03');
  });


  it('falls back to empty strings for missing category/account/description', () => {
    const t = toTransaction({
      ...base,
      description: null,
      category_id: null,
      account_id: null,
      categories: null,
      accounts: null,
    });
    expect(t.description).toBe('');
    expect(t.category).toBe('');
    expect(t.accountId).toBe('');
    expect(t.account).toBe('');
  });
});

describe('toAccount', () => {
  const row = {
    id: 'acc-1',
    name: 'HDFC Savings',
    type: 'bank',
    balance: 156420.5,
    currency: 'INR',
    color: '#004B8D',
    is_active: true,
    credit_limit: null as number | null,
    created_at: '2026-01-01T00:00:00+00:00',
  };

  it('maps a full account row', () => {
    const a = toAccount(row);
    expect(a).toEqual({
      id: 'acc-1',
      name: 'HDFC Savings',
      type: 'bank',
      balance: 156420.5,
      currency: 'INR',
      color: '#004B8D',
      isActive: true,
      creditLimit: undefined,
    });
  });

  it('coerces unknown types to other and null color to undefined', () => {
    const a = toAccount({ ...row, type: 'mystery', color: null });
    expect(a.type).toBe('other');
    expect(a.color).toBeUndefined();
  });

  it('maps credit_limit onto creditLimit for credit-type accounts (Phase 3.5c)', () => {
    const a = toAccount({
      ...row,
      type: 'credit',
      credit_limit: 300000,
    });
    expect(a.creditLimit).toBe(300000);
    expect(a.type).toBe('credit');
  });
});

describe('toCategory', () => {
  const base = {
    id: 'cat-1',
    user_id: 'u1',
    name: 'Groceries',
    type: 'expense',
    icon: 'utensils',
    color: '#F59E0B',
    parent_id: null,
    position: 0,
    deleted_at: null,
  };

  it('marks system rows (user_id IS NULL) as isSystem', () => {
    expect(toCategory({ ...base, user_id: null }).isSystem).toBe(true);
    expect(toCategory(base).isSystem).toBe(false);
  });

  it('coerces unknown types to expense and maps null strings to undefined', () => {
    const c = toCategory({ ...base, type: 'bogus', icon: null, color: null, parent_id: 'p1' });
    expect(c.type).toBe('expense');
    expect(c.iconName).toBeUndefined();
    expect(c.color).toBeUndefined();
    expect(c.parentId).toBe('p1');
  });
});

describe('toPerson', () => {
  it('maps an API row onto the entity shape', () => {
    expect(
      toPerson({ id: 'p1', name: 'Alice Johnson', note: 'Designer', balance: -850, transaction_count: 5 })
    ).toEqual({ id: 'p1', name: 'Alice Johnson', note: 'Designer', balance: 850, transactionCount: 5 });
  });

  it('negates the trigger balance so positive means they owe you', () => {
    // sync_person_balance stores SUM(credit) - SUM(debit). You received 5
    // (credit) and sent 100 (debit) → DB -95 → app +95 (they owe you).
    expect(toPerson({ id: 'p1', name: 'A', note: null, balance: -95, transaction_count: 2 }).balance).toBe(95);
    expect(toPerson({ id: 'p1', name: 'A', note: null, balance: 40, transaction_count: 1 }).balance).toBe(-40);
  });

  it('never produces -0 for a settled person', () => {
    expect(Object.is(toPerson({ id: 'p1', name: 'A', note: null, balance: 0, transaction_count: 0 }).balance, 0)).toBe(true);
  });

  it('maps phone when the column exists and omits it otherwise', () => {
    expect(toPerson({ id: 'p1', name: 'A', note: null, balance: 0, transaction_count: 0, phone: '+91 98765 43210' }).phone)
      .toBe('+91 98765 43210');
    expect(toPerson({ id: 'p1', name: 'A', note: null, balance: 0, transaction_count: 0, phone: null })).not.toHaveProperty('phone');
    expect(toPerson({ id: 'p1', name: 'A', note: null, balance: 0, transaction_count: 0 })).not.toHaveProperty('phone');
  });
});

describe('toPersonTransaction', () => {
  const base = {
    id: 'pt-1',
    person_id: 'p1',
    description: 'Logo design',
    amount: 500,
    type: 'credit',
    occurred_at: '2026-01-05T11:00:00+00:00',
  };

  it('keeps credit and slices the date', () => {
    const t = toPersonTransaction(base);
    expect(t.type).toBe('credit');
    expect(t.amount).toBe(500);
    expect(t.date).toBe('2026-01-05');
  });

  it('accepts only debit as debit; anything else defaults to credit', () => {
    expect(toPersonTransaction({ ...base, type: 'debit' }).type).toBe('debit');
    expect(toPersonTransaction({ ...base, type: 'bogus' }).type).toBe('credit');
  });
});

describe('toBusiness', () => {
  const row = {
    id: 'b1',
    name: 'Freelance Design',
    type: 'freelance',
    description: 'UI/UX design',
    monthly_income: 3500,
    total_income: 42000,
    transaction_count: 3,
    last_activity: '2026-02-12T10:00:00+00:00',
    created_at: '2023-01-01T00:00:00+00:00',
    is_active: true,
  };

  it('maps a full row and slices the dates', () => {
    const b = toBusiness(row);
    expect(b.type).toBe('freelance');
    expect(b.monthlyIncome).toBe(3500);
    expect(b.totalIncome).toBe(42000);
    expect(b.transactionCount).toBe(3);
    expect(b.lastActivity).toBe('2026-02-12');
    expect(b.createdAt).toBe('2023-01-01');
    expect(b.isActive).toBe(true);
  });

  it('coerces unknown types to other and null last_activity to null', () => {
    const b = toBusiness({ ...row, type: 'bogus', last_activity: null });
    expect(b.type).toBe('other');
    expect(b.lastActivity).toBeNull();
  });
});

describe('toBusinessTransaction', () => {
  it('maps income/expense rows to local date keys', () => {
    const income = toBusinessTransaction({
      id: 'bt-1',
      business_id: 'b1',
      description: 'Website design',
      amount: 2500,
      type: 'income',
      occurred_at: '2026-02-05T10:00:00+00:00',
      created_at: '2026-02-05T10:00:00+00:00',
    });
    expect(income).toEqual({
      id: 'bt-1',
      businessId: 'b1',
      description: 'Website design',
      amount: 2500,
      type: 'income',
      date: '2026-02-05',
      occurredAt: '2026-02-05T10:00:00+00:00',
      categoryId: undefined,
      createdAt: '2026-02-05',
    });
  });

  it('defaults unknown types to income', () => {
    const t = toBusinessTransaction({
      id: 'bt-2',
      business_id: 'b1',
      description: 'x',
      amount: 1,
      type: 'bogus',
      occurred_at: '2026-01-01T00:00:00+00:00',
      created_at: '2026-01-01T00:00:00+00:00',
    });
    expect(t.type).toBe('income');
  });
});

describe('toUser', () => {
  const authUser = {
    id: 'u1',
    email: 'sk@example.com',
    created_at: '2025-11-02T08:30:00+00:00',
    user_metadata: { full_name: 'OAuth Name' },
  };

  it('prefers the profiles row for the display name and carries createdAt from auth', () => {
    const user = toUser(authUser, { id: 'u1', full_name: 'Store Name' });
    expect(user).toEqual({
      id: 'u1',
      email: 'sk@example.com',
      name: 'Store Name',
      createdAt: '2025-11-02T08:30:00+00:00',
    });
  });

  it('falls back to OAuth metadata when profiles.full_name is null', () => {
    expect(toUser(authUser, { id: 'u1', full_name: null }).name).toBe('OAuth Name');
  });

  it('falls back to the email local part when nothing else is available', () => {
    expect(toUser({ id: 'u1', email: 'sk@example.com' }, null).name).toBe('sk');
  });

  it('keeps an intentionally cleared name instead of re-filling it', () => {
    expect(toUser(authUser, { id: 'u1', full_name: '' }).name).toBe('');
  });

  it('degrades to empty strings rather than undefined', () => {
    expect(toUser({ id: 'u1' }, null)).toEqual({
      id: 'u1',
      email: '',
      name: '',
      createdAt: '',
    });
  });
});