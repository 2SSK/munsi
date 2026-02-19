/**
 * Mock User Data
 * 
 * Seed data for users including demo credentials for development.
 * 
 * @module services/mock/data/users
 */

import type { User } from '@/services/types';

/**
 * Demo user credentials for development
 * These credentials work with the mock auth service
 */
export const DEMO_CREDENTIALS = {
  email: 'demo@munsi.app',
  password: 'demo123',
} as const;

/**
 * Seed users for development and testing
 */
export const seedUsers: User[] = [
  {
    id: 'user-001',
    email: 'demo@munsi.app',
    name: 'Demo User',
    createdAt: '2025-01-01T00:00:00Z',
  },
  {
    id: 'user-002',
    email: 'test@munsi.app',
    name: 'Test User',
    createdAt: '2025-06-15T00:00:00Z',
  },
];

/**
 * Demo user instance for easy access
 */
export const demoUser: User = seedUsers[0];
