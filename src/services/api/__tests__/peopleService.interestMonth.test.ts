/**
 * people_transactions.interest_month (020_hardening.sql, review M3).
 *
 * Interest rows carry the local 'YYYY-MM' they accrue for; a partial unique
 * index (person_id, interest_month) WHERE category = 'interest' makes a second
 * accrual for the same month fail with 23505 instead of double-charging.
 */
import { ApiPeopleService } from '../peopleService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn(), getSession: jest.fn() },
    from: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['select', 'insert', 'eq']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  return builder;
}

const savedRow = {
  id: 'pt1',
  person_id: 'p1',
  description: 'Interest accrued - October 2026',
  amount: 10,
  type: 'debit',
  occurred_at: '2026-10-20T06:00:00Z',
  category: 'interest',
};

const input = {
  personId: 'p1',
  description: 'Interest accrued - October 2026',
  amount: 10,
  type: 'debit' as const,
  date: '2026-10-20T06:00:00Z',
  category: 'interest' as const,
  interestMonth: '2026-10',
};

describe('ApiPeopleService.createTransaction interest_month', () => {
  let service: ApiPeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiPeopleService();
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  });

  it('writes interest_month when given', async () => {
    const builder = makeBuilder({ data: savedRow, error: null });
    supabase.from.mockReturnValue(builder);

    await service.createTransaction(input);

    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'interest', interest_month: '2026-10' })
    );
  });

  it('omits interest_month for ordinary rows', async () => {
    const builder = makeBuilder({ data: { ...savedRow, category: 'principal' }, error: null });
    supabase.from.mockReturnValue(builder);

    await service.createTransaction({ ...input, category: 'principal', interestMonth: undefined });

    expect(builder.insert.mock.calls[0][0]).not.toHaveProperty('interest_month');
  });

  it('maps a duplicate month (23505) to CONFLICT', async () => {
    supabase.from.mockReturnValue(
      makeBuilder({ data: null, error: { code: '23505', message: 'duplicate key value' } })
    );

    await expect(service.createTransaction(input)).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('retries without interest_month while the column is not deployed (PGRST204)', async () => {
    const missing = makeBuilder({
      data: null,
      error: { code: 'PGRST204', message: "Could not find the 'interest_month' column" },
    });
    const ok = makeBuilder({ data: savedRow, error: null });
    supabase.from.mockReturnValueOnce(missing).mockReturnValueOnce(ok);

    const result = await service.createTransaction(input);

    expect(ok.insert.mock.calls[0][0]).not.toHaveProperty('interest_month');
    expect(result.id).toBe('pt1');
  });
});
