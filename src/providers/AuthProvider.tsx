import React, { createContext, useContext, useEffect, useState, PropsWithChildren } from 'react';
import { supabase, setupSupabaseAutoRefresh } from '@/services/supabase/client';
import type { Session } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const cleanup = setupSupabaseAutoRefresh();

    supabase.auth.getSession()
      .then((res) => {
        setSession((res as any).data?.session ?? null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        console.error('[AuthProvider] getSession error', err);
        setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event: string, newSession: Session | null) => {
      setSession(newSession ?? null);
    });

    return () => {
      try { (data?.subscription as any)?.unsubscribe?.(); } catch (_) { /* ignore */ }
      try { cleanup?.(); } catch (_) { /* ignore */ }
    };
  }, []);

  const value: AuthContextType = {
    session,
    isLoading,
    isAuthenticated: !!session,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export default AuthProvider;
