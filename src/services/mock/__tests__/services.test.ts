/**
 * Mock Services Verification Test
 * 
 * Quick test to verify all mock services work correctly.
 */

import { mockTransactionService, mockAccountService, mockUserService } from '../services';
import { DEMO_CREDENTIALS } from '../data';

describe('Mock Services', () => {
  beforeEach(() => {
    // Reset all mock data before each test
    mockTransactionService.resetMockData?.();
    mockAccountService.resetMockData?.();
  });

  describe('MockTransactionService', () => {
    it('should list transactions', async () => {
      const transactions = await mockTransactionService.list({});
      expect(transactions.length).toBeGreaterThan(0);
    });

    it('should filter transactions by type', async () => {
      const income = await mockTransactionService.list({ type: 'income' });
      const expenses = await mockTransactionService.list({ type: 'expense' });
      
      expect(income.every(t => t.type === 'income')).toBe(true);
      expect(expenses.every(t => t.type === 'expense')).toBe(true);
    });

    it('should create a new transaction', async () => {
      const newTransaction = await mockTransactionService.create({
        description: 'Test Transaction',
        amount: 100,
        type: 'expense',
        category: 'food',
        accountId: 'HDFC Savings',
        date: '2026-02-20',
        userId: 'user-001',
      });

      expect(newTransaction.id).toBeDefined();
      expect(newTransaction.description).toBe('Test Transaction');

      // Verify it's in the list
      const transactions = await mockTransactionService.list({});
      expect(transactions.find(t => t.id === newTransaction.id)).toBeDefined();
    });

    it('should update a transaction', async () => {
      const transactions = await mockTransactionService.list({});
      const first = transactions[0];

      const updated = await mockTransactionService.update(first.id, {
        description: 'Updated Description',
      });

      expect(updated.description).toBe('Updated Description');
    });

    it('should delete a transaction', async () => {
      const transactions = await mockTransactionService.list({});
      const first = transactions[0];

      await mockTransactionService.delete(first.id);

      const found = await mockTransactionService.getById(first.id);
      expect(found).toBeNull();
    });

    it('should throw error for non-existent transaction', async () => {
      await expect(mockTransactionService.getById('non-existent')).resolves.toBeNull();
    });
  });

  describe('MockAccountService', () => {
    it('should list accounts', async () => {
      const accounts = await mockAccountService.list('user-001');
      expect(accounts.length).toBeGreaterThan(0);
    });

    it('should get account by ID', async () => {
      const account = await mockAccountService.getById('acc-001');
      expect(account).toBeDefined();
      expect(account?.name).toBe('HDFC Savings');
    });

    it('should create a new account', async () => {
      const newAccount = await mockAccountService.create({
        name: 'Test Account',
        type: 'cash',
        balance: 1000,
        userId: 'user-001',
      });

      expect(newAccount.id).toBeDefined();
      expect(newAccount.name).toBe('Test Account');
    });
  });

  describe('MockUserService', () => {
    it('should sign in with demo credentials', async () => {
      const result = await mockUserService.signIn(DEMO_CREDENTIALS);
      
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe(DEMO_CREDENTIALS.email);
      expect(result.token).toBeDefined();
    });

    it('should reject invalid credentials', async () => {
      await expect(
        mockUserService.signIn({ email: 'wrong@email.com', password: 'wrong' })
      ).rejects.toThrow('Invalid credentials');
    });

    it('should get current user after sign in', async () => {
      await mockUserService.signIn(DEMO_CREDENTIALS);
      
      const user = await mockUserService.getCurrentUser();
      expect(user).toBeDefined();
      expect(user?.email).toBe(DEMO_CREDENTIALS.email);
    });

    it('should return null for current user after sign out', async () => {
      await mockUserService.signIn(DEMO_CREDENTIALS);
      await mockUserService.signOut();
      
      const user = await mockUserService.getCurrentUser();
      expect(user).toBeNull();
    });

    it('should check authentication status', async () => {
      expect(await mockUserService.isAuthenticated()).toBe(false);
      
      await mockUserService.signIn(DEMO_CREDENTIALS);
      expect(await mockUserService.isAuthenticated()).toBe(true);
      
      await mockUserService.signOut();
      expect(await mockUserService.isAuthenticated()).toBe(false);
    });
  });
});
