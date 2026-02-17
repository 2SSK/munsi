import { renderHook, waitFor } from '@testing-library/react-native';
import { useTransactions } from '../useTransactions';
import { transactionService } from '../../services/transactionService';

// Mock the transaction service
jest.mock('../../services/transactionService', () => ({
  transactionService: {
    fetchTransactions: jest.fn(),
  },
}));

describe('useTransactions', () => {
  const mockTransactions = [
    {
      id: '1',
      description: 'Coffee',
      amount: 5.5,
      type: 'expense' as const,
      category: 'food',
      account: 'Cash',
      date: '2026-02-15',
    },
    {
      id: '2',
      description: 'Salary',
      amount: 5000,
      type: 'income' as const,
      category: 'salary',
      account: 'Bank',
      date: '2026-02-15',
    },
    {
      id: '3',
      description: 'Groceries',
      amount: 150,
      type: 'expense' as const,
      category: 'food',
      account: 'Credit Card',
      date: '2026-02-14',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch transactions on mount', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue(mockTransactions);

    const { result } = renderHook(() => useTransactions());

    // Initially loading
    expect(result.current.isLoading).toBe(true);
    expect(result.current.transactions).toEqual([]);

    // Wait for data to load
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.transactions).toEqual(mockTransactions);
    expect(result.current.error).toBeNull();
    expect(transactionService.fetchTransactions).toHaveBeenCalledTimes(1);
  });

  it('should calculate stats correctly', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue(mockTransactions);

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Income: 5000
    // Expenses: 5.5 + 150 = 155.5
    // Balance: 5000 - 155.5 = 4844.5
    expect(result.current.stats.income).toBe(5000);
    expect(result.current.stats.expenses).toBe(155.5);
    expect(result.current.stats.balance).toBe(4844.5);
  });

  it('should handle empty transactions', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue([]);

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.transactions).toEqual([]);
    expect(result.current.stats).toEqual({
      income: 0,
      expenses: 0,
      balance: 0,
    });
  });

  it('should handle fetch errors', async () => {
    const errorMessage = 'Network error';
    (transactionService.fetchTransactions as jest.Mock).mockRejectedValue(
      new Error(errorMessage)
    );

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe(errorMessage);
    expect(result.current.transactions).toEqual([]);
  });

  it('should handle non-Error exceptions', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockRejectedValue('String error');

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe('Failed to fetch transactions');
  });

  it('should support refetch', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue(mockTransactions);

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Call refetch
    result.current.refetch();

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(transactionService.fetchTransactions).toHaveBeenCalledTimes(2);
  });

  it('should reset error on successful refetch', async () => {
    // First call fails
    (transactionService.fetchTransactions as jest.Mock).mockRejectedValueOnce(
      new Error('Network error')
    );

    const { result } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.error).toBe('Network error');
    });

    // Second call succeeds
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValueOnce(mockTransactions);

    result.current.refetch();

    await waitFor(() => {
      expect(result.current.error).toBeNull();
    });

    expect(result.current.transactions).toEqual(mockTransactions);
  });

  it('should recalculate stats when transactions change', async () => {
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue(mockTransactions);

    const { result, rerender } = renderHook(() => useTransactions());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const firstStats = result.current.stats;
    expect(firstStats.income).toBe(5000);

    // Change mock data
    const newTransactions = [
      ...mockTransactions,
      {
        id: '4',
        description: 'Bonus',
        amount: 1000,
        type: 'income' as const,
        category: 'salary',
        account: 'Bank',
        date: '2026-02-16',
      },
    ];
    (transactionService.fetchTransactions as jest.Mock).mockResolvedValue(newTransactions);

    // Refetch
    result.current.refetch();

    await waitFor(() => {
      expect(result.current.stats.income).toBe(6000);
    });
  });
});
