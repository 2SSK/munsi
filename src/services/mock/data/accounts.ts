/**
 * Mock Account Data
 * 
 * Seed data for accounts representing various financial account types.
 * Includes bank accounts, cash, credit cards, and digital wallets.
 * 
 * @module services/mock/data/accounts
 */

import type { Account } from '@/types';

/**
 * Seed accounts for development and testing
 * Represents typical Indian user's financial accounts
 */
export const seedAccounts: Account[] = [
  {
    id: 'acc-001',
    name: 'HDFC Savings',
    type: 'bank',
    balance: 156420.50,
    pending: 22000,
    color: '#004B8D',
  },
  {
    id: 'acc-002',
    name: 'ICICI Credit',
    type: 'credit',
    balance: -24875.00,
    pending: -5000,
    creditLimit: 300000,
    color: '#F58220',
  },
  {
    id: 'acc-003',
    name: 'Cash',
    type: 'cash',
    balance: 8500.00,
    color: '#10B981',
  },
  {
    id: 'acc-004',
    name: 'Paytm Wallet',
    type: 'wallet',
    balance: 2450.75,
    color: '#00BAF2',
  },
  {
    id: 'acc-005',
    name: 'GPay Wallet',
    type: 'wallet',
    balance: 1230.00,
    color: '#4285F4',
  },
  {
    id: 'acc-006',
    name: 'SBI Fixed Deposit',
    type: 'bank',
    balance: 500000.00,
    color: '#1E3A8A',
  },
];

/**
 * Account type metadata for UI display
 */
export const accountTypeMeta: Record<Account['type'], { label: string; icon: string }> = {
  bank: { label: 'Bank Account', icon: 'building-2' },
  cash: { label: 'Cash', icon: 'banknote' },
  credit: { label: 'Credit Card', icon: 'credit-card' },
  wallet: { label: 'Digital Wallet', icon: 'wallet' },
  investment: { label: 'Investment', icon: 'trending-up' },
  other: { label: 'Other', icon: 'more-horizontal' },
};
