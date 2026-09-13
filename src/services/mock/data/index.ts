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

// People data
export { mockPeople, mockPersonTransactions } from './people';
export type { Person, PersonTransaction } from './people';

// Income source data
export { mockIncomeSources, mockSourceTransactions } from './incomeSources';
export type { IncomeSource, IncomeSourceType, SourceTransaction } from './incomeSources';
