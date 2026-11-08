import { RestoreError, toRestoreError } from '../api/backupApi';

describe('toRestoreError', () => {
  it('flags a missing RPC (migration 015 not applied) as rpcMissing', () => {
    const error = toRestoreError({
      code: 'PGRST202',
      message: 'Could not find the function public.restore_backup(payload) in the schema cache',
    });
    expect(error).toBeInstanceOf(RestoreError);
    expect(error.code).toBe('rpcMissing');
  });

  it('maps ownership and reference failures raised by the RPC', () => {
    expect(toRestoreError({ code: '42501', message: '2 of 2 accounts belong to another account' }).code).toBe(
      'foreignRows',
    );
    expect(toRestoreError({ code: '23503', message: 'references an account' }).code).toBe('brokenReference');
  });

  it('keeps the server message for anything else', () => {
    const error = toRestoreError({ code: '23514', message: 'check constraint' });
    expect(error.code).toBe('failed');
    expect(error.message).toBe('check constraint');
  });
});
