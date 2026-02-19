/**
 * Mock User Service
 * 
 * In-memory implementation of IUserService for development and testing.
 * Provides mock authentication with demo credentials.
 * 
 * @module services/mock/services/userService
 */

import type { IUserService, User, Credentials, AuthResult } from '@/services/types';
import { ServiceError } from '@/services/types';
import { seedUsers, DEMO_CREDENTIALS } from '../data';

/**
 * Simple base64 encoding for React Native (Buffer not available)
 */
function base64Encode(str: string): string {
  try {
    return btoa(unescape(encodeURIComponent(str)));
  } catch {
    return btoa(str);
  }
}

function base64Decode(str: string): string {
  try {
    return decodeURIComponent(escape(atob(str)));
  } catch {
    return atob(str);
  }
}

/**
 * Generate a mock JWT token
 */
function generateMockToken(userId: string): string {
  const payload = {
    sub: userId,
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  return `mock-token-${base64Encode(JSON.stringify(payload))}`;
}

/**
 * Decode a mock JWT token
 */
function decodeMockToken(token: string): { userId: string; exp: number } | null {
  try {
    if (!token.startsWith('mock-token-')) {
      return null;
    }
    const payload = JSON.parse(base64Decode(token.replace('mock-token-', '')));
    return {
      userId: payload.sub,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Current session state
 */
interface Session {
  user: User;
  token: string;
}

let currentSession: Session | null = null;

/**
 * Mock implementation of IUserService
 */
export class MockUserService implements IUserService {
  private debug: boolean;

  constructor(debug: boolean = false) {
    this.debug = debug;
    if (this.debug) {
      console.log('[MockUserService] Initialized');
    }
  }

  /**
   * Sign in with credentials
   * Accepts demo credentials or any email with password "demo123"
   */
  async signIn(credentials: Credentials): Promise<AuthResult> {
    if (this.debug) {
      console.log('[MockUserService] signIn called with email:', credentials.email);
    }

    // Validate credentials
    const isValidDemo = 
      credentials.email === DEMO_CREDENTIALS.email &&
      credentials.password === DEMO_CREDENTIALS.password;

    const isValidAny = 
      credentials.email.includes('@') &&
      credentials.password === 'demo123';

    if (!isValidDemo && !isValidAny) {
      throw ServiceError.unauthorized('Invalid credentials. Use demo@munsi.app / demo123');
    }

    // Find or create user
    let user = seedUsers.find((u) => u.email === credentials.email);

    if (!user) {
      // Create a new user for the credentials
      user = {
        id: `user-${Date.now()}`,
        email: credentials.email,
        name: credentials.email.split('@')[0],
        createdAt: new Date().toISOString(),
      };
    }

    // Create session
    const token = generateMockToken(user.id);
    currentSession = { user, token };

    if (this.debug) {
      console.log('[MockUserService] Signed in user:', user.id);
    }

    return { user, token };
  }

  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    if (this.debug) {
      console.log('[MockUserService] signOut called');
    }

    currentSession = null;

    if (this.debug) {
      console.log('[MockUserService] Signed out');
    }
  }

  /**
   * Get current authenticated user
   */
  async getCurrentUser(): Promise<User | null> {
    if (this.debug) {
      console.log('[MockUserService] getCurrentUser called');
    }

    if (!currentSession) {
      return null;
    }

    // Check if token is expired
    const decoded = decodeMockToken(currentSession.token);
    if (!decoded || decoded.exp < Date.now()) {
      currentSession = null;
      return null;
    }

    return currentSession.user;
  }

  /**
   * Get user by ID
   */
  async getById(id: string): Promise<User | null> {
    if (this.debug) {
      console.log('[MockUserService] getById called with id:', id);
    }

    // Check current session first
    if (currentSession?.user.id === id) {
      return currentSession.user;
    }

    // Check seed users
    return seedUsers.find((u) => u.id === id) || null;
  }

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    if (this.debug) {
      console.log('[MockUserService] isAuthenticated called');
    }

    const user = await this.getCurrentUser();
    return user !== null;
  }

  /**
   * Auto-sign in demo user (for development)
   */
  async autoSignInDemo(): Promise<AuthResult> {
    if (this.debug) {
      console.log('[MockUserService] autoSignInDemo called');
    }

    return this.signIn({
      email: DEMO_CREDENTIALS.email,
      password: DEMO_CREDENTIALS.password,
    });
  }
}

/**
 * Singleton instance for convenience
 */
export const mockUserService = new MockUserService(__DEV__);
