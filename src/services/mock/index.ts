/**
 * Mock Services Module
 * 
 * Central export point for all mock services and data.
 * Provides in-memory implementations for development and testing.
 * 
 * @module services/mock
 */

// ==========================================
// Mock Data
// ==========================================

// Seed data
export { 
  seedTransactions,
  seedAccounts, 
  accountTypeMeta,
  seedUsers, 
  demoUser, 
  DEMO_CREDENTIALS 
} from './data';

// People data (People tab + person detail screens)
export { mockPeople, mockPersonTransactions } from './data';
export type { Person, PersonTransaction } from './data';

// Income source data (Business tab + business detail screens)
export { mockIncomeSources, mockSourceTransactions } from './data';
export type { IncomeSource, IncomeSourceType, SourceTransaction } from './data';

// Legacy mock data (kept for backward compatibility with category icons)
export {
  mockAccounts,
  mockTransactions,
  mockCategories,
  groupTransactionsByDate,
} from './mockData';

// Legacy types from mockData (for backward compatibility)
export type {
  Account,
  Transaction,
  Category,
  TransactionGroup,
} from './mockData';

// Aliased types for explicit naming
export type {
  Account as MockAccount,
  Transaction as MockTransaction,
} from './mockData';

// ==========================================
// Mock Services
// ==========================================

// Service implementations
export { 
  MockTransactionService, 
  mockTransactionService,
  MockAccountService, 
  mockAccountService,
  MockUserService, 
  mockUserService,
} from './services';

// ==========================================
// Types
// ==========================================

export type { User, Credentials, AuthResult } from '@/services/types';
