/**
 * ApiAccountService.delete() — review H5.
 *
 * Deleting an account used to be a bare `DELETE FROM accounts`: the FK cascade
 * removed the account's transactions but left the other leg of every transfer
 * as a phantom in another account, and orphaned the receipt objects in
 * storage. The `delete_account` RPC (020_hardening.sql) soft-deletes the
 * paired legs and returns what the client must clean up. Until 020 is applied
 * the service falls back to the old DELETE.
 */
import { ApiAccountService } from '../accountService';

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

function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['select', 'delete', 'eq']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  return builder;
}

const ACCOUNT_ID = 'f4183cfa-0000-4000-8000-000000000001';

describe('ApiAccountService.delete', () => {
  let service: ApiAccountService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiAccountService();
    supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  });

  it('calls the delete_account RPC and returns affected ids and receipt keys', async () => {
    supabase.rpc.mockResolvedValue({
      data: [{ transaction_ids: ['t1', 't2-leg'], object_keys: ['u1/t1/a.jpg'] }],
      error: null,
    });

    const result = await service.delete(ACCOUNT_ID);

    expect(supabase.rpc).toHaveBeenCalledWith('delete_account', { p_account_id: ACCOUNT_ID });
    expect(supabase.from).not.toHaveBeenCalled();
    expect(result).toEqual({ transactionIds: ['t1', 't2-leg'], attachmentKeys: ['u1/t1/a.jpg'] });
  });

  it('accepts a single-object RPC payload and null arrays', async () => {
    supabase.rpc.mockResolvedValue({
      data: { transaction_ids: null, object_keys: null },
      error: null,
    });

    await expect(service.delete(ACCOUNT_ID)).resolves.toEqual({
      transactionIds: [],
      attachmentKeys: [],
    });
  });

  it('falls back to a plain DELETE when the RPC is not deployed (PGRST202)', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    const builder = makeBuilder({ data: { id: ACCOUNT_ID }, error: null });
    supabase.from.mockReturnValue(builder);

    const result = await service.delete(ACCOUNT_ID);

    expect(supabase.from).toHaveBeenCalledWith('accounts');
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith('id', ACCOUNT_ID);
    expect(result).toEqual({ transactionIds: [], attachmentKeys: [] });
  });

  it('maps "account not found" (P0002) to NOT_FOUND', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { code: 'P0002', message: 'Account not found' },
    });

    await expect(service.delete(ACCOUNT_ID)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('surfaces other RPC errors without falling back', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });

    await expect(service.delete(ACCOUNT_ID)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(supabase.from).not.toHaveBeenCalled();
  });
});
