/**
 * API User Service
 *
 * Real Supabase-backed implementation of IUserService.
 * Delegates to supabase.auth for credentials and to auth.users / profiles
 * for profile data.
 *
 * @module services/api/userService
 */

import type { IUserService, User, Credentials, AuthResult } from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import type { TablesUpdate } from '@/types/database.types';
import { toServiceError } from './supabaseUtils';

/**
 * Shape returned by supabase.auth.admin (not available to anon keys) — the
 * client-side profile sources are the session user and the profiles table.
 */
type ProfileRow = {
  id: string;
  full_name: string | null;
};

/**
 * The subset of the auth user that the profile mapper reads.
 */
type AuthUserLike = {
  id: string;
  email?: string | null;
  created_at?: string | null;
  user_metadata?: { full_name?: string | null } | null;
};

/**
 * Columns of `profiles` that the app writes.
 *
 * Declared here rather than in src/services/types.ts because IUserService is a
 * frozen contract: the profile surface is additive and does not change the
 * auth-only surface the rest of the app depends on.
 */
export interface ProfileUpdateData {
  fullName?: string;
  avatarPath?: string;
  currency?: string;
  timezone?: string;
  locale?: string;
}

/**
 * Map an auth user plus its `profiles` row onto the app `User` shape.
 *
 * Display-name precedence: the `profiles` row (the app's own source of truth,
 * written by `updateProfile`) → OAuth `user_metadata.full_name` → the email
 * local part. `createdAt` comes from the auth user, which is the only place
 * sign-up time is recorded.
 */
export function toUser(authUser: AuthUserLike, profile: ProfileRow | null): User {
  return {
    id: authUser.id,
    email: authUser.email ?? '',
    name:
      profile?.full_name ??
      authUser.user_metadata?.full_name ??
      authUser.email?.split('@')[0] ??
      '',
    createdAt: authUser.created_at ?? '',
  };
}

/**
 * API implementation of IUserService
 */
export class ApiUserService implements IUserService {
  /**
   * Read the signed-in user's own profile row. RLS (`profiles_owner`,
   * `id = auth.uid()`) means a non-caller id returns null.
   */
  private async fetchProfileRow(id: string): Promise<ProfileRow | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Get profile');
    }
    return (data as unknown as ProfileRow | null) ?? null;
  }

  /** Resolve the current auth user or throw UNAUTHORIZED. */
  private async requireAuthUser(): Promise<AuthUserLike> {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      throw toServiceError(error, 'Get current user');
    }
    const authUser = data?.user;
    if (!authUser) {
      throw new ServiceError('Authentication required', 'UNAUTHORIZED', 401);
    }
    return authUser;
  }

  /**
   * Sign in with email + password via Supabase Auth
   */
  async signIn(credentials: Credentials): Promise<AuthResult> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: credentials.email,
      password: credentials.password,
    });

    if (error) {
      throw toServiceError(error, 'Sign in');
    }
    if (!data.session || !data.user) {
      throw ServiceError.unauthorized('Sign in failed');
    }

    return {
      user: toUser(data.user, null),
      token: data.session.access_token,
    };
  }

  /**
   * Sign out the current user
   */
  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw toServiceError(error, 'Sign out');
    }
  }

  /**
   * Get the current authenticated user (from the stored session / profiles)
   */
  async getCurrentUser(): Promise<User | null> {
    const authUser = await this.requireAuthUser();
    const profile = await this.fetchProfileRow(authUser.id);

    return toUser(authUser, profile);
  }

  /**
   * Get a user by ID (client-side: only the signed-in user's own profile
   * is reachable via RLS; other users return null).
   */
  async getById(id: string): Promise<User | null> {
    const { data } = await supabase.auth.getUser();
    const authUser = data?.user;
    if (authUser?.id !== id) return null;

    return toUser(authUser, await this.fetchProfileRow(id));
  }

  /**
   * Update the signed-in user's own profile row.
   *
   * Only the supplied fields are written. The `profiles_owner` RLS policy
   * (FORCE'd, `id = auth.uid()`) restricts the write to the caller's own row,
   * so no additional user_id filter is needed here.
   *
   * Note: ROADMAP 3.1 lists a `me()` read. `getCurrentUser()` above is that
   * read — it is the member of the frozen IUserService contract — so a second
   * `me()` alias was deliberately not added.
   */
  async updateProfile(data: ProfileUpdateData): Promise<User> {
    const authUser = await this.requireAuthUser();

    const patch: TablesUpdate<'profiles'> = {};
    if (data.fullName !== undefined) patch.full_name = data.fullName;
    if (data.avatarPath !== undefined) patch.avatar_path = data.avatarPath;
    if (data.currency !== undefined) patch.currency = data.currency;
    if (data.timezone !== undefined) patch.timezone = data.timezone;
    if (data.locale !== undefined) patch.locale = data.locale;

    // Nothing to write — return current state instead of issuing a no-op update.
    if (Object.keys(patch).length === 0) {
      return toUser(authUser, await this.fetchProfileRow(authUser.id));
    }

    const { data: row, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', authUser.id)
      .select('id, full_name')
      .single();

    if (error) {
      throw toServiceError(error, 'Update profile');
    }
    if (!row) {
      throw ServiceError.notFound('Profile', authUser.id);
    }

    return toUser(authUser, row as unknown as ProfileRow);
  }

  /**
   * Check if a user is currently authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    const { data } = await supabase.auth.getUser();
    return Boolean(data?.user);
  }
}

/**
 * Singleton instance
 */
export const apiUserService = new ApiUserService();