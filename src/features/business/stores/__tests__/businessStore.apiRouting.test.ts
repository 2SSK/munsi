/**
 * Business Store — API Routing Tests (Phase 3.2)
 *
 * Proves the business store's request semantics: filters pass through,
 * concurrent fetches share one request, and writes patch the store with the
 * server row (no list refetch — stats are derived from the rows).
 */

import { act } from '@testing-library/react-native';
import { useBusinessStore } from '../businessStore';
import { businessApi } from '../../api';
import type { Business, BusinessTransaction } from '@/types';

// Mock the feature api layer like the mock-mode suite does.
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
    id: 'b-1',
    name: 'Textile Shop',
    type: 'business',
    monthlyIncome: 20000,
    totalIncome: 50000,
    transactionCount: 5,
    lastActivity: '2026-02-01',
    createdAt: '2026-01-01',
    isActive: true,
  },
];

const mockTransactions: BusinessTransaction[] = [
  {
    id: 't-1',
    businessId: 'b-1',
    description: 'Sale',
    amount: 500,
    type: 'income',
    date: '2026-02-10',
    category: 'sales',
    createdAt: '2026-02-10T00:00:00.000Z',
  },
];

describe('businessStore api routing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useBusinessStore.getState().reset();

    // Default resolvers so refetches always land on arrays.
    (businessApi.businesses.list as jest.Mock).mockResolvedValue(mockBusinesses);
    (businessApi.transactions.list as jest.Mock).mockResolvedValue(mockTransactions);
  });

  // ==========================================
  // Filter pass-through
  // ==========================================

  it('passes businessId through to transactions.list()', async () => {
    await act(async () => {
      await useBusinessStore.getState().fetchTransactions('b-1');
    });

    expect(businessApi.transactions.list).toHaveBeenCalledWith({ businessId: 'b-1' });
  });

  it('passes type/isActive/search filters through to businesses.list()', async () => {
    const filters = { type: 'business' as const, isActive: true, search: 'text' };

    await act(async () => {
      await useBusinessStore.getState().fetchBusinesses(filters);
    });

    expect(businessApi.businesses.list).toHaveBeenCalledWith(filters);
  });

  // ==========================================
  // Refetch-after-mutate
  // ==========================================

  it('shares one request between concurrent fetchAll calls', async () => {
    (businessApi.businesses.list as jest.Mock).mockResolvedValue(mockBusinesses);
    (businessApi.transactions.list as jest.Mock).mockResolvedValue(mockTransactions);
    await act(async () => {
      await Promise.all([useBusinessStore.getState().fetchAll(), useBusinessStore.getState().fetchAll()]);
    });
    expect(businessApi.businesses.list).toHaveBeenCalledTimes(1);
    expect(businessApi.transactions.list).toHaveBeenCalledTimes(1);
  });

  it('a per-business fetch replaces only that business\'s rows', async () => {
    const other = { ...mockTransactions[0], id: 'x', businessId: 'b-other' };
    useBusinessStore.setState({ transactions: [...mockTransactions, other] });
    (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce([]);
    await act(async () => {
      await useBusinessStore.getState().fetchTransactions('b-1');
    });
    expect(useBusinessStore.getState().transactions.map((t) => t.id)).toContain('x');
  });

  it('createTransaction swaps in the server row without refetching the list', async () => {
    const created: BusinessTransaction = {
      id: 't-new',
      businessId: 'b-1',
      description: 'New sale',
      amount: 1000,
      type: 'income',
      date: '2026-02-18',
      category: 'sales',
      createdAt: '2026-02-18T00:00:00.000Z',
    };
    (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce(mockTransactions);
    (businessApi.transactions.create as jest.Mock).mockResolvedValueOnce(created);

    await act(async () => {
      await useBusinessStore.getState().fetchTransactions();
    });
    await act(async () => {
      await useBusinessStore.getState().createTransaction({
        businessId: 'b-1',
        description: 'New sale',
        amount: 1000,
        type: 'income',
        date: '2026-02-18',
        category: 'sales',
      });
    });

    expect(businessApi.transactions.create).toHaveBeenCalled();
    // only the screen's initial load — no refetch after the write
    expect(businessApi.transactions.list).toHaveBeenCalledTimes(1);
    expect(useBusinessStore.getState().transactions).toEqual([
      created,
      ...mockTransactions,
    ]);
  });

  it('deleteBusiness removes it and its cascaded rows locally (no refetch)', async () => {
    useBusinessStore.setState({ businesses: mockBusinesses, transactions: mockTransactions });
    (businessApi.businesses.delete as jest.Mock).mockResolvedValueOnce(undefined);
    (businessApi.businesses.list as jest.Mock).mockResolvedValueOnce([]);
    (businessApi.transactions.list as jest.Mock).mockResolvedValueOnce([]);

    await act(async () => {
      await useBusinessStore.getState().deleteBusiness('b-1');
    });

    expect(businessApi.businesses.delete).toHaveBeenCalledWith('b-1');
    expect(businessApi.businesses.list).not.toHaveBeenCalled();
    expect(businessApi.transactions.list).not.toHaveBeenCalled();
    expect(useBusinessStore.getState().businesses).toEqual([]);
    expect(useBusinessStore.getState().transactions).toEqual([]);
  });
});