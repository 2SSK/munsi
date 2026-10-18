/**
 * ApiPeopleService.listLedgerRows: every people_transactions row of the user in
 * ONE query, only the columns needed to net balances per person.
 */
import { ApiPeopleService, __resetNetRpcForTests } from '../peopleService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> & { then?: unknown } = {};
  for (const method of ['select', 'eq', 'order', 'range']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.then = (resolve: (r: QueryResult) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return builder;
}

describe('ApiPeopleService.listLedgerRows', () => {
  let service: ApiPeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiPeopleService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  });

  it('should fetch person_id/type/amount for the user in a single query', async () => {
    const builder = makeBuilder({
      data: [
        { person_id: 'a', type: 'debit', amount: '100.50' },
        { person_id: 'b', type: 'credit', amount: 20 },
      ],
      error: null,
    });
    supabase.from.mockReturnValue(builder);

    const rows = await service.listLedgerRows();

    expect(supabase.from).toHaveBeenCalledTimes(1);
    expect(supabase.from).toHaveBeenCalledWith('people_transactions');
    expect(builder.select).toHaveBeenCalledWith('person_id, type, amount');
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'u1');
    // Paged (PostgREST caps unpaged selects at max_rows).
    expect(builder.range).toHaveBeenCalledWith(0, 999);
    expect(rows).toEqual([
      { personId: 'a', type: 'debit', amount: 100.5 },
      { personId: 'b', type: 'credit', amount: 20 },
    ]);
  });

  it('should return [] when there are no rows', async () => {
    supabase.from.mockReturnValue(makeBuilder({ data: null, error: null }));
    await expect(service.listLedgerRows()).resolves.toEqual([]);
  });

  it('should throw a ServiceError on a query error', async () => {
    supabase.from.mockReturnValue(makeBuilder({ data: null, error: { code: '42501', message: 'denied' } }));
    await expect(service.listLedgerRows()).rejects.toThrow();
  });
});

describe('ApiPeopleService.listNetBalances', () => {
  let service: ApiPeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    __resetNetRpcForTests();
    service = new ApiPeopleService();
  });

  it('maps person_net_balances() rows (numeric as string) in the app sign', async () => {
    supabase.rpc.mockResolvedValue({
      data: [
        { person_id: 'a', net: '120.50' },
        { person_id: 'b', net: -5 },
      ],
      error: null,
    });
    await expect(service.listNetBalances()).resolves.toEqual([
      { personId: 'a', net: 120.5 },
      { personId: 'b', net: -5 },
    ]);
    expect(supabase.rpc).toHaveBeenCalledWith('person_net_balances');
  });

  it('returns null (caller falls back) when the RPC is not deployed, and stops asking', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    await expect(service.listNetBalances()).resolves.toBeNull();
    await expect(service.listNetBalances()).resolves.toBeNull();
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('throws other RPC errors', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } });
    await expect(service.listNetBalances()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
