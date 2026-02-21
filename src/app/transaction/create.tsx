/**
 * Create Transaction Page
 *
 * Full-screen page for creating a new transaction.
 * Uses the CreateTransactionForm component with navigation integration.
 */

import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { Alert, Keyboard } from 'react-native';
import {
  CreateTransactionForm,
  type CreateTransactionFormData,
} from '@/features/personal/components/create-transaction';
import { mockAccounts } from '@/data/mockData';

// Simple in-memory storage for demo purposes
// In production, this would use Supabase or similar
const pendingTransactions: any[] = [];

export default function CreateTransactionScreen() {
  const router = useRouter();

  const handleSubmit = useCallback(
    async (data: CreateTransactionFormData) => {
      try {
        Keyboard.dismiss();

        // Create transaction object
        const transaction = {
          id: `tx_${Date.now()}`,
          description: data.description || (data.transactionType === 'income' ? 'Income' : 'Expense'),
          amount: parseFloat(data.amount),
          type: data.transactionType,
          category: data.categoryId || 'general',
          account: data.accountId || mockAccounts[0]?.id || 'cash',
          date: data.date.toISOString().split('T')[0],
          // Include receipt image info for future upload
          receiptUri: data.receiptImage?.uri || null,
        };

        // Store transaction (in real app, this would call Supabase)
        pendingTransactions.push(transaction);
        console.log('[CreateTransaction] Transaction saved:', transaction);

        // Show success feedback
        Alert.alert(
          'Success',
          `${data.transactionType === 'income' ? 'Income' : 'Expense'} of $${data.amount} added successfully!`,
          [
            {
              text: 'OK',
              onPress: () => router.back(),
            },
          ]
        );
      } catch (error) {
        console.error('[CreateTransaction] Error:', error);
        throw error; // Let the form handle the error display
      }
    },
    [router]
  );

  const handleCancel = useCallback(() => {
    router.back();
  }, [router]);

  return (
    <CreateTransactionForm
      onSubmit={handleSubmit}
      onCancel={handleCancel}
      defaultAccountId={mockAccounts[0]?.id}
      title="Add Transaction"
    />
  );
}
