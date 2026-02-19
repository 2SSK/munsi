/**
 * Mock Transaction Data
 * 
 * Seed data for transactions with realistic Indian financial scenarios.
 * Covers various categories, accounts, and transaction types.
 * 
 * @module services/mock/data/transactions
 */

import type { Transaction } from '@/types';

/**
 * Seed transactions for development and testing
 * Uses 2026 dates for realistic "current" data
 */
export const seedTransactions: Transaction[] = [
  // February 2026 - Recent transactions
  {
    id: 'txn-001',
    description: 'Salary - February',
    amount: 75000,
    type: 'income',
    category: 'salary',
    account: 'HDFC Savings',
    date: '2026-02-01',
  },
  {
    id: 'txn-002',
    description: 'Apartment Rent',
    amount: 22000,
    type: 'expense',
    category: 'home',
    account: 'HDFC Savings',
    date: '2026-02-01',
  },
  {
    id: 'txn-003',
    description: 'BigBasket Grocery',
    amount: 3847,
    type: 'expense',
    category: 'food',
    account: 'ICICI Credit',
    date: '2026-02-03',
  },
  {
    id: 'txn-004',
    description: 'Swiggy Food Order',
    amount: 542,
    type: 'expense',
    category: 'food',
    account: 'Paytm Wallet',
    date: '2026-02-04',
  },
  {
    id: 'txn-005',
    description: 'Uber Ride to Office',
    amount: 285,
    type: 'expense',
    category: 'transport',
    account: 'Paytm Wallet',
    date: '2026-02-05',
  },
  {
    id: 'txn-006',
    description: 'Amazon Prime Subscription',
    amount: 1499,
    type: 'expense',
    category: 'tech',
    account: 'ICICI Credit',
    date: '2026-02-06',
  },
  {
    id: 'txn-007',
    description: 'Electricity Bill - BESCOM',
    amount: 2150,
    type: 'expense',
    category: 'home',
    account: 'HDFC Savings',
    date: '2026-02-07',
  },
  {
    id: 'txn-008',
    description: 'Freelance Payment - Client XYZ',
    amount: 25000,
    type: 'income',
    category: 'freelance',
    account: 'HDFC Savings',
    date: '2026-02-10',
  },
  {
    id: 'txn-009',
    description: 'Medplus Medicines',
    amount: 1250,
    type: 'expense',
    category: 'health',
    account: 'Cash',
    date: '2026-02-12',
  },
  {
    id: 'txn-010',
    description: 'Zomato Order',
    amount: 680,
    type: 'expense',
    category: 'food',
    account: 'GPay Wallet',
    date: '2026-02-14',
  },
  {
    id: 'txn-011',
    description: 'Indigo Flight Booking',
    amount: 6500,
    type: 'expense',
    category: 'travel',
    account: 'ICICI Credit',
    date: '2026-02-15',
  },
  {
    id: 'txn-012',
    description: 'Petrol - Shell',
    amount: 1500,
    type: 'expense',
    category: 'transport',
    account: 'Cash',
    date: '2026-02-16',
  },
  {
    id: 'txn-013',
    description: 'Cafe Coffee Day',
    amount: 250,
    type: 'expense',
    category: 'coffee',
    account: 'GPay Wallet',
    date: '2026-02-17',
  },
  {
    id: 'txn-014',
    description: 'Cult.fit Gym Membership',
    amount: 12999,
    type: 'expense',
    category: 'health',
    account: 'HDFC Savings',
    date: '2026-02-18',
  },
  {
    id: 'txn-015',
    description: 'Myntra Shopping',
    amount: 3249,
    type: 'expense',
    category: 'shopping',
    account: 'ICICI Credit',
    date: '2026-02-19',
  },
  // January 2026 - Previous month
  {
    id: 'txn-016',
    description: 'Salary - January',
    amount: 75000,
    type: 'income',
    category: 'salary',
    account: 'HDFC Savings',
    date: '2026-01-01',
  },
  {
    id: 'txn-017',
    description: 'Apartment Rent',
    amount: 22000,
    type: 'expense',
    category: 'home',
    account: 'HDFC Savings',
    date: '2026-01-01',
  },
  {
    id: 'txn-018',
    description: 'Dividend - Mutual Funds',
    amount: 3500,
    type: 'income',
    category: 'investment',
    account: 'HDFC Savings',
    date: '2026-01-15',
  },
  {
    id: 'txn-019',
    description: 'Mobile Recharge - Jio',
    amount: 239,
    type: 'expense',
    category: 'tech',
    account: 'Paytm Wallet',
    date: '2026-01-20',
  },
  {
    id: 'txn-020',
    description: 'Dinner at Restaurant',
    amount: 2800,
    type: 'expense',
    category: 'food',
    account: 'ICICI Credit',
    date: '2026-01-25',
  },
];
