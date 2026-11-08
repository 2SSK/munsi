/**
 * Tests for ApiTransactionService.delete().
 *
 * delete() is a SOFT delete — it flips `is_deleted` rather than issuing a hard
 * DELETE. That is not a stylistic choice: every read path filters
 * `is_deleted = false`, the four partial indexes on `transactions` are keyed on
 * it, and a hard DELETE would cascade into `attachments.transaction_id`
 * (ON DELETE CASCADE) while discarding the row's `audit_logs` trail.
 *
 * The Supabase client is mocked with a chainable builder so each test can assert
 * the exact call sequence the service issues.
 */
import { ApiTransactionService } from '../transactionService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

/** Chainable builder that resolves to `result` on the terminal `.single()`. */
function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['select', 'update', 'delete', 'eq']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  return builder;
}

const authUser = { id: 'u1', email: 'sk@example.com' };

describe('ApiTransactionService.delete', () => {
  let service: ApiTransactionService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiTransactionService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
  });

  it('soft-deletes by flagging is_deleted instead of removing the row', async () => {
    const builder = makeBuilder({ data: { id: 't1' }, error: null });
    supabase.from.mockReturnValue(builder);

    await service.delete('t1');

    expect(supabase.from).toHaveBeenCalledWith('transactions');
    // A hard delete would be builder.delete(); soft delete must not call it.
    expect(builder.delete).not.toHaveBeenCalled();
    expect(builder.update).toHaveBeenCalledWith({ is_deleted: true });
  });

  it('scopes the write to the caller, the row, and not-already-deleted', async () => {
    const builder = makeBuilder({ data: { id: 't1' }, error: null });
    supabase.from.mockReturnValue(builder);

    await service.delete('t1');

    const eqArgs = builder.eq.mock.calls.map((call: unknown[]) => call);
    expect(eqArgs).toEqual([
      ['id', 't1'],
      ['user_id', 'u1'],
      ['is_deleted', false],
    ]);
  });

  it('surfaces a wrapped ServiceError when the write fails', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'permission denied' } });
    supabase.from.mockReturnValue(builder);

    await expect(service.delete('t1')).rejects.toThrow(/permission denied/i);
  });
});
