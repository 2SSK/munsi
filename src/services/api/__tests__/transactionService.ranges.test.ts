/**
 * ApiTransactionService: ranged + paged list (no truncation at PostgREST's
 * max_rows, no unused categories join) and the all-time account aggregate
 * (RPC, with a light-row fallback while migration 018 is not applied).
 */
import { ApiTransactionService, __resetBalanceRpcForTests } from '../transactionService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn(), getSession: jest.fn() },
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

/** Chainable PostgREST stand-in; `range(from, to)` slices `rows`. */
function makeBuilder(rows: unknown[], error: unknown = null) {
  const calls: Record<string, unknown[][]> = {};
  let slice: [number, number] | null = null;
  const builder: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'gte', 'lte', 'order', 'limit']) {
    builder[method] = jest.fn((...args: unknown[]) => {
      (calls[method] ??= []).push(args);
      return builder;
    });
  }
  builder.range = jest.fn((from: number, to: number) => {
    (calls.range ??= []).push([from, to]);
    slice = [from, to];
    return builder;
  });
  builder.then = (resolve: (r: QueryResult) => unknown, reject?: (e: unknown) => unknown) => {
    const data = slice ? rows.slice(slice[0], slice[1] + 1) : rows;
    return Promise.resolve({ data: error ? null : data, error }).then(resolve, reject);
  };
  return { builder, calls };
}

const row = (i: number) => ({
  id: `t${i}`,
  description: null,
  amount: '10.00',
  type: 'expense',
  category_id: 'c',
  account_id: 'a1',
  occurred_at: '2026-02-10T08:00:00Z',
  metadata: {},
  accounts: { name: 'Cash' },
});

describe('ApiTransactionService.list (ranged, paged)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  });

  it('applies the date range and selects no categories join', async () => {
    const builders: Array<ReturnType<typeof makeBuilder>> = [];
    supabase.from.mockImplementation(() => {
      const b = makeBuilder([row(1)]);
      builders.push(b);
      return b.builder;
    });

    const result = await new ApiTransactionService().list({
      startDate: '2025-12-01T00:00:00.000Z',
    });

    expect(result).toHaveLength(1);
    const { calls } = builders[0];
    expect(String(calls.select[0][0])).not.toContain('categories(');
    expect(calls.gte).toEqual([['occurred_at', '2025-12-01T00:00:00.000Z']]);
    expect(calls.lte).toBeUndefined();
    expect(calls.eq).toEqual(
      expect.arrayContaining([
        ['user_id', 'u1'],
        ['is_deleted', false],
      ])
    );
  });

  it('pages past 1000 rows instead of silently truncating', async () => {
    const all = Array.from({ length: 1500 }, (_, i) => row(i));
    supabase.from.mockImplementation(() => makeBuilder(all).builder);

    const result = await new ApiTransactionService().list({});

    expect(result).toHaveLength(1500);
    expect(supabase.from).toHaveBeenCalledTimes(2);
  });
});

describe('ApiTransactionService.accountNet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    __resetBalanceRpcForTests();
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  });

  it('uses account_balance_deltas() when deployed', async () => {
    supabase.rpc.mockResolvedValue({ data: [{ account_id: 'a1', net: '-12.50' }], error: null });

    await expect(new ApiTransactionService().accountNet()).resolves.toEqual({
      kind: 'rpc',
      rows: [{ account_id: 'a1', net: '-12.50' }],
    });
    expect(supabase.rpc).toHaveBeenCalledWith('account_balance_deltas');
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('falls back to light rows (4 columns, paged) when the RPC is missing, and stops asking', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'missing' } });
    const builders: Array<ReturnType<typeof makeBuilder>> = [];
    supabase.from.mockImplementation(() => {
      const b = makeBuilder([{ account_id: 'a1', type: 'income', amount: 5, metadata: null }]);
      builders.push(b);
      return b.builder;
    });
    const service = new ApiTransactionService();

    const first = await service.accountNet();
    await service.accountNet();

    expect(first.kind).toBe('rows');
    expect(builders[0].calls.select[0][0]).toBe('account_id, type, amount, metadata');
    expect(builders[0].calls.range[0]).toEqual([0, 999]);
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('surfaces other RPC errors', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } });
    await expect(new ApiTransactionService().accountNet()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
