/**
 * Mock Data Barrel Export
 * 
 * Central export point for all mock data.
 * 
 * @module services/mock/data
 */

// Transaction data
export { seedTransactions } from './transactions';

// Account data
export { seedAccounts, accountTypeMeta } from './accounts';

// User data
export { seedUsers, demoUser, DEMO_CREDENTIALS } from './users';

// Income source data
export { mockIncomeSources, mockSourceTransactions } from './incomeSources';
export type { IncomeSource, IncomeSourceType, SourceTransaction } from './incomeSources';

// Category data (canonical system-default tree for the ICategoryService seam)
export { seedCategories } from './categories';
export type { CategoryEntity } from '@/services/types';
