/**
 * Regression tests for ApiAccountService.update().
 *
 * Device bug: toggling "Active" in Settings → Accounts failed with
 *   ServiceError: Account "<id>" not found
 * The is_active flag never reached the PATCH body, so PostgREST received an
 * empty `{}` update. An empty PATCH is a no-op that returns zero rows, and the
 * trailing `.single()` turned that into PGRST116 → NOT_FOUND.
 */
import { ApiAccountService } from '../accountService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['select', 'update', 'eq']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  builder.maybeSingle = jest.fn(async () => result);
  return builder;
}

const row = {
  id: 'f4183cfa-0000-4000-8000-000000000001',
  name: 'HDFC',
  type: 'bank',
  balance: 100,
  currency: 'INR',
  color: null,
  is_active: false,
  credit_limit: null,
  created_at: '2026-01-01T00:00:00Z',
};

describe('ApiAccountService.update', () => {
  let service: ApiAccountService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiAccountService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  });

  it('writes is_active=false when deactivating and maps the returned row', async () => {
    const builder = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValue(builder);

    const result = await service.update(row.id, { isActive: false });

    expect(builder.update).toHaveBeenCalledWith({ is_active: false });
    expect(builder.eq).toHaveBeenCalledWith('id', row.id);
    expect(result.isActive).toBe(false);
  });

  it('does not issue an empty PATCH (which PostgREST answers with zero rows)', async () => {
    const builder = makeBuilder({ data: { ...row, is_active: true }, error: null });
    supabase.from.mockReturnValue(builder);

    const result = await service.update(row.id, {});

    expect(builder.update).not.toHaveBeenCalled();
    expect(result.id).toBe(row.id);
  });
});
