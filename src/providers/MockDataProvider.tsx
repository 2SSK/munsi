/**
 * Mock Data Provider
 * 
 * Provides mock user context for development and testing.
 * Auto-signs in the demo user on mount for seamless development.
 * 
 * @module providers/MockDataProvider
 */

import React, { createContext, useContext, useEffect, useState, useCallback, PropsWithChildren } from 'react';
import type { User, AuthResult } from '@/services/types';
import { mockUserService } from '@/services/mock/services';
import { DEMO_CREDENTIALS } from '@/services/mock/data';

// ==========================================
// Context Types
// ==========================================

interface MockAuthContextType {
  /** Current authenticated user */
  user: User | null;
  /** User ID (convenience) */
  userId: string | null;
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  /** Whether auth state is being loaded */
  isLoading: boolean;
  /** Sign in with credentials */
  signIn: (email: string, password: string) => Promise<AuthResult>;
  /** Sign out current user */
  signOut: () => Promise<void>;
}

// ==========================================
// Context
// ==========================================

const MockAuthContext = createContext<MockAuthContextType | undefined>(undefined);

// ==========================================
// Provider Component
// ==========================================

interface MockDataProviderProps {
  children: React.ReactNode;
  /** Whether to auto-sign in demo user on mount */
  autoSignIn?: boolean;
}

/**
 * Mock Data Provider Component
 * Provides authentication context with mock data
 */
export function MockDataProvider({ 
  children, 
  autoSignIn = true 
}: MockDataProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  /**
   * Check existing session on mount
   */
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // Check for existing session
        const currentUser = await mockUserService.getCurrentUser();
        
        if (currentUser) {
          setUser(currentUser);
        } else if (autoSignIn) {
          // Auto-sign in demo user for development
          const result = await mockUserService.autoSignInDemo();
          setUser(result.user);
        }
      } catch (error) {
        console.error('[MockDataProvider] Auth initialization failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, [autoSignIn]);

  /**
   * Sign in handler
   */
  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const result = await mockUserService.signIn({ email, password });
    setUser(result.user);
    return result;
  }, []);

  /**
   * Sign out handler
   */
  const signOut = useCallback(async () => {
    await mockUserService.signOut();
    setUser(null);
  }, []);

  const value: MockAuthContextType = {
    user,
    userId: user?.id ?? null,
    isAuthenticated: user !== null,
    isLoading,
    signIn,
    signOut,
  };

  return (
    <MockAuthContext.Provider value={value}>
      {children}
    </MockAuthContext.Provider>
  );
}

// ==========================================
// Hooks
// ==========================================

/**
 * Hook to access mock auth context
 * @throws Error if used outside MockDataProvider
 */
export function useMockUser(): MockAuthContextType {
  const context = useContext(MockAuthContext);
  if (context === undefined) {
    throw new Error('useMockUser must be used within a MockDataProvider');
  }
  return context;
}

/**
 * Hook to get current user ID
 * Convenience hook for components that only need the ID
 */
export function useUserId(): string | null {
  const { userId } = useMockUser();
  return userId;
}

/**
 * Hook to check if user is authenticated
 * Convenience hook for protected routes/components
 */
export function useIsAuthenticated(): boolean {
  const { isAuthenticated } = useMockUser();
  return isAuthenticated;
}

/**
 * Hook to check if auth is loading
 */
export function useIsAuthLoading(): boolean {
  const { isLoading } = useMockUser();
  return isLoading;
}
