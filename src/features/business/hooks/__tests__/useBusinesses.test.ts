/**
 * useBusinesses Hook Tests
 * 
 * Tests for the businesses hook that uses the Zustand store.
 */

import { act } from '@testing-library/react-native';
import { useBusinesses } from '../useBusinesses';
import { useBusinessStore } from '../../stores/businessStore';
import { businessApi } from '../../api';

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

const mockBusinesses = [
  {
    id: 'biz_1',
    name: 'Freelance Design',
    type: 'freelance' as const,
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
    type: 'rental' as const,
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
    name: 'Stock Portfolio',
    type: 'investment' as const,
    description: 'Dividend stocks',
    monthlyIncome: 450,
    totalIncome: 5400,
    transactionCount: 12,
    lastActivity: '2024-01-10',
    createdAt: '2023-01-01',
    isActive: true,
  },
];

describe('useBusinesses', () => {
  beforeEach(() => {
    // Reset store to initial state
    useBusinessStore.getState().reset();
    jest.clearAllMocks();
  });

  describe('store integration', () => {
    it('should have empty businesses initially', () => {
      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual([]);
    });

    it('should fetch businesses via store action', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual(mockBusinesses);
      expect(state.error).toBeNull();
    });

    it('should calculate stats correctly', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toHaveLength(3);

      // Stats should be calculated from businesses and transactions
      const activeCount = state.businesses.filter((b) => b.isActive).length;
      expect(activeCount).toBe(3);

      const totalMonthlyIncome = state.businesses.reduce((sum, b) => sum + b.monthlyIncome, 0);
      expect(totalMonthlyIncome).toBe(5750);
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

    it('should handle empty businesses', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce([]);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      const state = useBusinessStore.getState();
      expect(state.businesses).toEqual([]);
      expect(state.error).toBeNull();
    });

    it('should support refetch', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValue(mockBusinesses);

      // First fetch
      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      expect(businessApi.businesses.list).toHaveBeenCalledTimes(1);

      // Refetch
      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      expect(businessApi.businesses.list).toHaveBeenCalledTimes(2);
    });

    it('should clear error on successful refetch', async () => {
      // First call fails
      (businessApi.businesses.list as jest.Mock).mockRejectedValueOnce(new Error('network failed'));

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      expect(useBusinessStore.getState().error).toBe('Network error. Please check your connection.');

      // Second call succeeds
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses();
      });

      expect(useBusinessStore.getState().error).toBeNull();
      expect(useBusinessStore.getState().businesses).toEqual(mockBusinesses);
    });
  });

  describe('filter integration', () => {
    it('should filter by type', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses({ type: 'freelance' });
      });

      expect(businessApi.businesses.list).toHaveBeenCalledWith({ type: 'freelance' });
    });

    it('should filter by active status', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses({ isActive: true });
      });

      expect(businessApi.businesses.list).toHaveBeenCalledWith({ isActive: true });
    });

    it('should filter by search query', async () => {
      (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce(mockBusinesses);

      await act(async () => {
        await useBusinessStore.getState().fetchBusinesses({ search: 'design' });
      });

      expect(businessApi.businesses.list).toHaveBeenCalledWith({ search: 'design' });
    });
  });

  describe('loading states', () => {
    it('should track loading state during fetch', async () => {
      let resolvePromise: (value: typeof mockBusinesses) => void;
      const fetchPromise = new Promise<typeof mockBusinesses>((resolve) => {
        resolvePromise = resolve;
      });
      (businessApi.businesses.list as jest.Mock).mockReturnValueOnce(fetchPromise);

      // Start fetch (don't await)
      act(() => {
        useBusinessStore.getState().fetchBusinesses();
      });

      // Should be loading
      expect(useBusinessStore.getState().isLoadingBusinesses).toBe(true);

      // Resolve fetch
      await act(async () => {
        resolvePromise!(mockBusinesses);
        await fetchPromise;
      });

      // Should no longer be loading
      expect(useBusinessStore.getState().isLoadingBusinesses).toBe(false);
    });
  });
});
