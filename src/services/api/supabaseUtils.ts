/**
 * Shared helpers for the real Supabase-backed API services.
 *
 * - toServiceError: normalizes PostgREST / auth / network failures into the
 *   ServiceError taxonomy used by the rest of the app (NOT_FOUND, FORBIDDEN,
 *   CONFLICT, VALIDATION_ERROR, NETWORK_ERROR, INTERNAL_ERROR).
 * - requireUserId: resolves the acting user — either an explicit userId (for
 *   tests / contexts where it is already known) or the signed-in Supabase user.
 * - escapeLike: sanitizes user input for PostgREST ilike filters.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase/client';
import { ServiceError } from '@/services/types';

type ErrorLike = {
  code?: string;
  message?: string;
  name?: string;
  details?: string;
  hint?: string;
};

const NETWORK_ERROR_PATTERN = /^(failed to fetch|network|timeout|econnrefused|socket hang up|fetch failed)/i;

/**
 * Map any error raised by the Supabase client (PostgREST error codes,
 * auth errors, network failures, or a ServiceError that should pass through)
 * onto a stable ServiceError.
 */
export function toServiceError(error: unknown, context: string): ServiceError {
  if (error instanceof ServiceError) return error;

  const err: ErrorLike =
    typeof error === 'object' && error !== null ? (error as ErrorLike) : { message: String(error) };
  const code = err.code;
  const message = err.message ?? String(error);

  switch (code) {
    case 'PGRST116': // row set returned no rows (e.g. .single() on a missing row)
      return ServiceError.notFound(context);
    case '42501': // insufficient_privilege (RLS blocks the operation)
    case 'PGRST301':
      return new ServiceError(`${context}: permission denied`, 'FORBIDDEN', 403, { code });
    case '23505': // unique_violation
      return new ServiceError(`${context}: duplicate record`, 'CONFLICT', 409, { code });
    case '23503': // foreign_key_violation
    case '22P02': // invalid_text_representation (bad uuid / enum)
    case '23514': // check_violation
      return new ServiceError(`${context}: ${message}`, 'VALIDATION_ERROR', 400, { code });
    default:
      if (err.name === 'AuthApiError' && /invalid login credentials/i.test(message)) {
        return new ServiceError('Invalid email or password', 'UNAUTHORIZED', 401);
      }
      if (NETWORK_ERROR_PATTERN.test(message)) {
        return new ServiceError(`${context}: network error`, 'NETWORK_ERROR', 503);
      }
      return new ServiceError(`${context}: ${message}`, 'INTERNAL_ERROR', 500, { code });
  }
}

/**
 * Resolve the acting user id. When `userId` is provided it wins (explicitly
 * scoped calls, tests); otherwise fall back to the signed-in Supabase session.
 * Throws ServiceError('UNAUTHORIZED') when no user can be determined.
 */
export async function requireUserId(userId?: string): Promise<string> {
  if (userId) return userId;

  const { data } = await supabase.auth.getUser();
  const id = data?.user?.id;
  if (!id) {
    throw new ServiceError('Authentication required', 'UNAUTHORIZED', 401);
  }
  return id;
}

export type Supabase = SupabaseClient<any, any, any>;

/**
 * Escape a user-supplied value for use inside a PostgREST `ilike` filter so
 * that literal `%` / `_` characters cannot widen the pattern.
 */
export function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, (ch) => `\\${ch}`);
}