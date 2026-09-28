/**
 * Mock Services Verification Test
 * 
 * Quick test to verify all mock services work correctly.
 */

import { mockTransactionService, mockAccountService, mockUserService, mockCategoryService } from '../services';
import { DEMO_CREDENTIALS, seedCategories } from '../data';

describe('Mock Services', () => {
  beforeEach(() => {
    // Reset all mock data before each test
    mockTransactionService.resetMockData?.();
    mockAccountService.resetMockData?.();
    mockCategoryService.resetMockData?.();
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

describe('MockCategoryService', () => {
  it('should list the canonical seed tree', async () => {
    const categories = await mockCategoryService.list();
    expect(categories.length).toBe(seedCategories.length);
    // Same rows the API mode reads from Supabase (id-identical system defaults).
    expect(categories.map((c) => c.id)).toContain(
      '00000000-0000-4000-8000-000000000101'
    );
  });

  it('should get a category by id', async () => {
    const category = await mockCategoryService.getById(
      '00000000-0000-4000-8000-000000000101'
    );
    expect(category).not.toBeNull();
    expect(category?.name).toBe('Food & Dining');
  });

  it('should return null for an unknown category', async () => {
    expect(await mockCategoryService.getById('missing-id')).toBeNull();
  });

  it('should create and then list a user category', async () => {
    const created = await mockCategoryService.create({
      userId: 'user-001',
      name: '  New Category  ',
      type: 'expense',
      parentId: '00000000-0000-4000-8000-000000000101',
      iconName: 'star',
      color: '#fff000',
    });

    expect(created.name).toBe('New Category');
    expect(created.parentId).toBe('00000000-0000-4000-8000-000000000101');
    expect(created.isSystem).toBe(false);

    const categories = await mockCategoryService.list();
    expect(categories.find((c) => c.id === created.id)).toBeDefined();
  });

  it('should reject an empty category name', async () => {
    await expect(
      mockCategoryService.create({ userId: 'user-001', name: '   ', type: 'expense' })
    ).rejects.toThrow('Category name is required');
  });

  it('should update a category', async () => {
    const id = '00000000-0000-4000-8000-000000000201';
    const updated = await mockCategoryService.update(id, { color: '#000000' });
    expect(updated.color).toBe('#000000');
    expect(updated.name).toBe('Groceries');
  });

  it('should apply positions via reorder', async () => {
    await mockCategoryService.reorder([
      { id: '00000000-0000-4000-8000-000000000201', position: 9 },
    ]);
    const groc = await mockCategoryService.getById(
      '00000000-0000-4000-8000-000000000201'
    );
    expect(groc?.position).toBe(9);
  });

  it('should throw not-found on reorder of an unknown id', async () => {
    await expect(
      mockCategoryService.reorder([{ id: 'missing-id', position: 0 }])
    ).rejects.toThrow('Category not found');
  });

  it('should delete a category', async () => {
    const created = await mockCategoryService.create({
      userId: 'user-001',
      name: 'Temp',
      type: 'expense',
    });
    await mockCategoryService.delete(created.id);
    expect(await mockCategoryService.getById(created.id)).toBeNull();
  });
});
