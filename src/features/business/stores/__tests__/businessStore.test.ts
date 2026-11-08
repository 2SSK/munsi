/**
 * Business Store Tests
 * 
 * Tests for the Zustand store actions and state management.
 */

import { act } from '@testing-library/react-native';
import { useBusinessStore } from '../businessStore';
import { businessApi } from '../../api';
import type { Business, BusinessTransaction } from '../../types';

// Mock the API
jest.mock('../../api', () => ({
  businessApi: {
    businesses: {
      list: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    transactions: {
      list: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

const mockBusinesses: Business[] = [
  {
    id: 'biz_1',
    name: 'Freelance Design',
    type: 'freelance',
    description: 'UI/UX design services',
    monthlyIncome: 3500,
    totalIncome: 42000,
    transactionCount: 24,
    lastActivity: '2024-01-15',
    createdAt: '2023-01-01',
    isActive: true,
  },
  {
    id: 'biz_2',
    name: 'Rental Property',
    type: 'rental',
    description: 'Downtown apartment',
    monthlyIncome: 1800,
    totalIncome: 21600,
    transactionCount: 12,
    lastActivity: '2024-01-01',
    createdAt: '2023-01-01',
    isActive: true,
  },
  {
    id: 'biz_3',
    name: 'Inactive Business',
    type: 'business',
    monthlyIncome: 0,
    totalIncome: 5000,
    transactionCount: 5,
    lastActivity: '2023-06-15',
    createdAt: '2022-01-01',
    isActive: false,
  },
];

const mockTransactions: BusinessTransaction[] = [
  {
    id: 'bt_1',
    businessId: 'biz_1',
    description: 'Website project',
    amount: 2500,
    type: 'income',
    date: '2024-01-15',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 'bt_2',
    businessId: 'biz_1',
    description: 'Software subscription',
    amount: 50,
    type: 'expense',
    date: '2024-01-10',
    createdAt: '2024-01-10T10:00:00Z',
  },
  {
    id: 'bt_3',
    businessId: 'biz_2',
    description: 'January rent',
    amount: 1800,
    type: 'income',
    date: '2024-01-01',
    createdAt: '2024-01-01T10:00:00Z',
  },
];

describe('businessStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    useBusinessStore.getState().reset();
    jest.clearAllMocks();
    // Every write re-fetches; model a server that echoes what was written
    // (refetch semantics are covered by businessStore.apiRouting).
    (businessApi.businesses.list as jest.Mock).mockImplementation(async () => useBusinessStore.getState().businesses);
    (businessApi.transactions.list as jest.Mock).mockImplementation(async () => useBusinessStore.getState().transactions);
  });

  // ==========================================
  // Initial State Tests
  // ==========================================

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const state = useBusinessStore.getState();

      expect(state.businesses).toEqual([]);
      expect(state.transactions).toEqual([]);
      expect(state.selectedBusinessId).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.isLoadingBusinesses).toBe(false);
      expect(state.isLoadingTransactions).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  // ==========================================
  // Fetch Actions Tests
  // ==========================================

  describe('fetchBusinesses', () => {
    it('should fetch businesses successfully', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual(mockBusinesses);
      expect(state.isLoadingBusinesses).toBe(false);
      expect(state.error).toBeNull();
    });

    it('should handle fetch errors', async () => {
      (businessApi.businesses.list as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual([]);
      expect(state.error).toBe('Network error. Please check your connection.');
    });

    it('should apply filters when fetching', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses({ type: 'freelance', isActive: true });
      });

      expect(businessApi.businesses.list).toHaveBeenCalledWith({ type: 'freelance', isActive: true });
    });
  });

  describe('fetchTransactions', () => {
    it('should fetch all transactions successfully', async () => {
      (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await useBusinessStore.getState().fetchTransactions();
      });

      const state = useBusinessStore.getState();
      expect(state.transactions).toEqual(mockTransactions);
      expect(state.isLoadingTransactions).toBe(false);
    });

    it('should fetch transactions for specific business', async () => {
      (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce([mockTransactions[0]]);

      await act(async () => {
        await useBusinessStore.getState().fetchTransactions('biz_1');
      });

      expect(businessApi.transactions.list).toHaveBeenCalledWith({ businessId: 'biz_1' });
    });
  });

  describe('fetchAll', () => {
    it('should fetch all data in parallel', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);
      (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);

      await act(async () => {
        await useBusinessStore.getState().fetchAll();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual(mockBusinesses);
      expect(state.transactions).toEqual(mockTransactions);
      expect(state.isLoading).toBe(false);
    });

    it('should handle fetchAll errors', async () => {
      (businessApi.businesses.list as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

      await act(async () => {
        await useBusinessStore.getState().fetchAll();
      });

      const state = useBusinessStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe('API Error');
    });
  });

  // ==========================================
  // Business CRUD Actions Tests
  // ==========================================

  describe('createBusiness', () => {
    it('should create business with optimistic update', async () => {
      const newBusiness: Business = {
        id: 'new-1',
        name: 'New Business',
        type: 'business',
        monthlyIncome: 2000,
        totalIncome: 0,
        transactionCount: 0,
        lastActivity: '2024-01-17',
        createdAt: '2024-01-17',
        isActive: true,
      };

      (businessApi.businesses.create as jest.Mock).mockResolvedValueOnce(newBusiness);

      const result = await act(async () => {
        return useBusinessStore.getState().createBusiness({
          name: 'New Business',
          type: 'business',
          monthlyIncome: 2000,
        });
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toContainEqual(newBusiness);
      expect(result).toEqual(newBusiness);
    });

    it('should add optimistic business immediately', () => {
      const createPromise = new Promise<Business>(() => {}); // Never resolves
      (businessApi.businesses.create as jest.Mock).mockReturnValueOnce(createPromise);

      // Start creation (don't await)
      useBusinessStore.getState().createBusiness({
        name: 'New Business',
        type: 'business',
      });

      const state = useBusinessStore.getState();
      // Should have a temp business
      expect(state.businesses).toHaveLength(1);
      expect(state.businesses[0].id).toMatch(/^temp_/);
    });

    it('should rollback on create error', async () => {
      (businessApi.businesses.create as jest.Mock).mockRejectedValueOnce(new Error('Create failed'));

      await act(async () => {
        try {
          await useBusinessStore.getState().createBusiness({
            name: 'New Business',
            type: 'business',
          });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual([]);
      expect(state.error).toBe('Create failed');
    });
  });

  describe('updateBusiness', () => {
    beforeEach(async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);
      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });
    });

    it('should update business with optimistic update', async () => {
      const updatedBusiness = { ...mockBusinesses[0], name: 'Updated Name' };
      (businessApi.businesses.update as jest.Mock).mockResolvedValueOnce(updatedBusiness);

      await act(async () => {
        await useBusinessStore.getState().updateBusiness('biz_1', { name: 'Updated Name' });
      });

      const state = useBusinessStore.getState();
      const updated = state.businesses.find((b) => b.id === 'biz_1');
      expect(updated?.name).toBe('Updated Name');
    });

    it('should throw if business not found', async () => {
      await act(async () => {
        try {
          await useBusinessStore.getState().updateBusiness('non-existent', { name: 'Test' });
          fail('Should have thrown');
        } catch (e) {
          expect((e as Error).message).toContain('not found');
        }
      });
    });

    it('should rollback on update error', async () => {
      (businessApi.businesses.update as jest.Mock).mockRejectedValueOnce(new Error('Update failed'));

      await act(async () => {
        try {
          await useBusinessStore.getState().updateBusiness('biz_1', { name: 'Test' });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = useBusinessStore.getState();
      const unchanged = state.businesses.find((b) => b.id === 'biz_1');
      expect(unchanged?.name).toBe('Freelance Design'); // Original value
      expect(state.error).toBe('Update failed');
    });
  });

  describe('deleteBusiness', () => {
    beforeEach(async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);
      (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await useBusinessStore.getState().fetchAll();
      });
    });

    it('should delete business with optimistic update', async () => {
      (businessApi.businesses.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await useBusinessStore.getState().deleteBusiness('biz_1');
      });

      const state = useBusinessStore.getState();
      expect(state.businesses.find((b) => b.id === 'biz_1')).toBeUndefined();
      // Should also remove associated transactions
      expect(state.transactions.filter((t) => t.businessId === 'biz_1')).toHaveLength(0);
    });

    it('should rollback on delete error', async () => {
      (businessApi.businesses.delete as jest.Mock).mockRejectedValueOnce(new Error('Delete failed'));

      await act(async () => {
        try {
          await useBusinessStore.getState().deleteBusiness('biz_1');
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = useBusinessStore.getState();
      expect(state.businesses.find((b) => b.id === 'biz_1')).toBeDefined();
      expect(state.error).toBe('Delete failed');
    });
  });

  // ==========================================
  // Transaction CRUD Actions Tests
  // ==========================================

  describe('createTransaction', () => {
    beforeEach(async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);
      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });
    });

    it('should create transaction with optimistic update', async () => {
      const newTransaction: BusinessTransaction = {
        id: 'new-tx-1',
        businessId: 'biz_1',
        description: 'New payment',
        amount: 500,
        type: 'income',
        date: '2024-01-17',
        createdAt: '2024-01-17T10:00:00Z',
      };

      (businessApi.transactions.create as jest.Mock).mockResolvedValueOnce(newTransaction);

      const result = await act(async () => {
        return useBusinessStore.getState().createTransaction({
          businessId: 'biz_1',
          description: 'New payment',
          amount: 500,
          type: 'income',
          date: '2024-01-17',
        });
      });

      const state = useBusinessStore.getState();
      expect(state.transactions).toContainEqual(newTransaction);
      expect(result).toEqual(newTransaction);
    });

    it('should rollback on create transaction error', async () => {
      (businessApi.transactions.create as jest.Mock).mockRejectedValueOnce(new Error('Create failed'));

      await act(async () => {
        try {
          await useBusinessStore.getState().createTransaction({
            businessId: 'biz_1',
            description: 'Test',
            amount: 100,
            type: 'income',
            date: '2024-01-17',
          });
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = useBusinessStore.getState();
      expect(state.transactions).toEqual([]);
      expect(state.error).toBe('Create failed');
    });
  });

  describe('deleteTransaction', () => {
    beforeEach(async () => {
      (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);
      await act(async () => {
        await useBusinessStore.getState().fetchTransactions();
      });
    });

    it('should delete transaction with optimistic update', async () => {
      (businessApi.transactions.delete as jest.Mock).mockResolvedValueOnce(undefined);

      await act(async () => {
        await useBusinessStore.getState().deleteTransaction('bt_1');
      });

      const state = useBusinessStore.getState();
      expect(state.transactions.find((t) => t.id === 'bt_1')).toBeUndefined();
    });

    it('should rollback on delete transaction error', async () => {
      (businessApi.transactions.delete as jest.Mock).mockRejectedValueOnce(new Error('Delete failed'));

      await act(async () => {
        try {
          await useBusinessStore.getState().deleteTransaction('bt_1');
          fail('Should have thrown');
        } catch (e) {
          // Expected
        }
      });

      const state = useBusinessStore.getState();
      expect(state.transactions.find((t) => t.id === 'bt_1')).toBeDefined();
      expect(state.error).toBe('Delete failed');
    });
  });

  // ==========================================
  // Selection Actions Tests
  // ==========================================

  describe('setSelectedBusiness', () => {
    it('should set selected business', () => {
      act(() => {
        useBusinessStore.getState().setSelectedBusiness('biz_1');
      });

      expect(useBusinessStore.getState().selectedBusinessId).toBe('biz_1');
    });

    it('should clear selected business with null', () => {
      act(() => {
        useBusinessStore.getState().setSelectedBusiness('biz_1');
      });
      expect(useBusinessStore.getState().selectedBusinessId).toBe('biz_1');

      act(() => {
        useBusinessStore.getState().setSelectedBusiness(null);
      });
      expect(useBusinessStore.getState().selectedBusinessId).toBeNull();
    });
  });

  // ==========================================
  // State Management Tests
  // ==========================================

  describe('setError', () => {
    it('should set error message', () => {
      act(() => {
        useBusinessStore.getState().setError('Test error');
      });

      expect(useBusinessStore.getState().error).toBe('Test error');
    });

    it('should clear error with null', () => {
      act(() => {
        useBusinessStore.getState().setError('Test error');
      });
      expect(useBusinessStore.getState().error).toBe('Test error');

      act(() => {
        useBusinessStore.getState().setError(null);
      });
      expect(useBusinessStore.getState().error).toBeNull();
    });
  });

  describe('reset', () => {
    it('should reset store to initial state', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
        useBusinessStore.getState().setSelectedBusiness('biz_1');
        useBusinessStore.getState().setError('Test error');
      });

      act(() => {
        useBusinessStore.getState().reset();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual([]);
      expect(state.transactions).toEqual([]);
      expect(state.selectedBusinessId).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });
});
