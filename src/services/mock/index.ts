/**
 * Mock Data Service
 * 
 * Centralized mock data exports for development and testing.
 * 
 * Usage:
 * import { mockTransactions, mockAccounts, mockCategories } from '@/services/mock';
 */

export {
  mockAccounts,
  mockTransactions,
  mockCategories,
  groupTransactionsByDate,
} from './mockData';

export type {
  Account,
  Transaction,
  Category,
  TransactionGroup,
} from './mockData';
