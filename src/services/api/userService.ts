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
import { toServiceError } from './supabaseUtils';

/**
 * Shape returned by supabase.auth.admin (not available to anon keys) — the
 * client-side profile sources are the session user and the profiles table.
 */
type ProfileRow = {
  id: string;
  full_name: string | null;
};

function currentUserFromProfile(row: ProfileRow | null, email?: string | null): User | null {
  if (!row) return null;
  return {
    id: row.id,
    email: email ?? '',
    name: row.full_name ?? '',
    createdAt: '',
  };
}

/**
 * API implementation of IUserService
 */
export class ApiUserService implements IUserService {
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
      user: {
        id: data.user.id,
        email: data.user.email ?? '',
        name: (data.user.user_metadata?.full_name as string) ?? data.user.email ?? '',
        createdAt: data.user.created_at ?? '',
      },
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
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      throw toServiceError(error, 'Get current user');
    }

    const authUser = data?.user;
    if (!authUser) return null;

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileError) {
      throw toServiceError(profileError, 'Get profile');
    }

    return currentUserFromProfile(profile as unknown as ProfileRow | null, authUser.email);
  }

  /**
   * Get a user by ID (client-side: only the signed-in user's own profile
   * is reachable via RLS; other users return null).
   */
  async getById(id: string): Promise<User | null> {
    const { data: authUser } = await supabase.auth.getUser();
    if (authUser?.user?.id !== id) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw toServiceError(error, 'Get user by id');
    }
    const row = data as unknown as ProfileRow | null;
    return currentUserFromProfile(row, authUser.user?.email);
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