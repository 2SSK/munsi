/**
 * Tests for the shared Supabase API helpers (supabaseUtils.ts):
 * PostgREST error-code mapping, no-user detection, and ilike escaping.
 */
import { toServiceError, escapeLike, requireUserId } from '../supabaseUtils';
import { ServiceError } from '@/services/types';

jest.mock('@/services/supabase/client', () => ({
  supabase: { auth: { getUser: jest.fn() } },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

describe('toServiceError', () => {
  it('passes ServiceError instances through unchanged', () => {
    const original = ServiceError.notFound('Transaction', 'abc');
    expect(toServiceError(original, 'ctx')).toBe(original);
  });

  it('maps PGRST116 (no rows) to NOT_FOUND / 404', () => {
    const err = toServiceError({ code: 'PGRST116', message: 'no rows' }, 'Transaction lookup');
    expect(err.code).toBe('NOT_FOUND');
    expect(err.statusCode).toBe(404);
  });

  it.each([
    ['42501', 'insufficient_privilege'],
    ['PGRST301', 'permission denied'],
  ])('maps %s to FORBIDDEN / 403', (code, message) => {
    const err = toServiceError({ code, message }, 'Accounts');
    expect(err.code).toBe('FORBIDDEN');
    expect(err.statusCode).toBe(403);
  });

  it('maps 23505 (unique violation) to CONFLICT / 409', () => {
    const err = toServiceError({ code: '23505', message: 'duplicate' }, 'Accounts');
    expect(err.code).toBe('CONFLICT');
    expect(err.statusCode).toBe(409);
  });

  it.each([
    ['23503', 'foreign key'],
    ['22P02', 'invalid text representation'],
    ['23514', 'check violation'],
  ])('maps %s to VALIDATION_ERROR / 400', (code, message) => {
    const err = toServiceError({ code, message }, 'Categories');
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.statusCode).toBe(400);
  });

  it('maps invalid-login AuthApiError to UNAUTHORIZED / 401', () => {
    const err = toServiceError(
      { name: 'AuthApiError', message: 'Invalid login credentials' },
      'Sign in'
    );
    expect(err.code).toBe('UNAUTHORIZED');
    expect(err.statusCode).toBe(401);
  });

  it.each(['Failed to fetch', 'Network request failed', 'timeout exceeded'])(
    'maps network-style message "%s" to NETWORK_ERROR / 503',
    (message) => {
      const err = toServiceError({ code: undefined, message }, 'Transactions');
      expect(err.code).toBe('NETWORK_ERROR');
      expect(err.statusCode).toBe(503);
    }
  );

  it('falls back to INTERNAL_ERROR / 500 for anything else', () => {
    const err = toServiceError({ code: '42P01', message: 'undefined_table' }, 'Transactions');
    expect(err.code).toBe('INTERNAL_ERROR');
    expect(err.statusCode).toBe(500);
  });

  it('handles non-object errors (strings) without crashing', () => {
    const err = toServiceError('boom', 'Accounts');
    expect(err.code).toBe('INTERNAL_ERROR');
    expect(err.statusCode).toBe(500);
  });
});

describe('escapeLike', () => {
  it('escapes % _ and backslash', () => {
    expect(escapeLike('50%_off\\x')).toBe('50\\%\\_off\\\\x');
  });

  it('leaves plain text untouched', () => {
    expect(escapeLike('grocery')).toBe('grocery');
  });
});

describe('requireUserId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns an explicitly-provided userId without touching auth', async () => {
    const id = await requireUserId('user-123');
    expect(id).toBe('user-123');
    expect(supabase.auth.getUser).not.toHaveBeenCalled();
  });

  it('resolves the id from the signed-in session', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'session-user' } },
      error: null,
    });
    await expect(requireUserId()).resolves.toBe('session-user');
  });

  it('throws UNAUTHORIZED when no user is signed in', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireUserId()).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 401 });
  });
});