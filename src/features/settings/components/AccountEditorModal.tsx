import React, { useCallback, useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable } from 'react-native';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { Button } from '@/components/ui/button';
import { cn } from '@/shared/utils/cn';
import { CURRENCIES } from '@/features/settings/constants';
import type { Account } from '@/types';
import type { CreateAccountInput, UpdateAccountInput } from '@/features/personal/types';

const ACCOUNT_TYPES: Account['type'][] = [
  'cash',
  'bank',
  'credit',
  'wallet',
  'investment',
  'other',
];

export const ACCOUNT_TYPE_LABELS: Record<Account['type'], string> = {
  cash: 'Cash',
  bank: 'Bank',
  credit: 'Credit',
  wallet: 'Wallet',
  investment: 'Investment',
  other: 'Other',
};

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: Account | null;
}

export default function AccountEditorModal({ visible, onClose, editing }: Props) {
  const createAccount = usePersonalStore((s) => s.createAccount);
  const updateAccount = usePersonalStore((s) => s.updateAccount);

  const [name, setName] = useState('');
  const [type, setType] = useState<Account['type']>('cash');
  const [currency, setCurrency] = useState('INR');
  const [balance, setBalance] = useState('');
  const [creditLimit, setCreditLimit] = useState('');

  useEffect(() => {
    if (visible) {
      setName(editing?.name ?? '');
      setType(editing?.type ?? 'cash');
      setCurrency(editing?.currency ?? 'INR');
      setBalance(editing ? String(editing.balance ?? 0) : '');
      setCreditLimit(editing?.creditLimit != null ? String(editing.creditLimit) : '');
    }
  }, [editing, visible]);

  const handleSave = useCallback(async () => {
    if (!name.trim()) return;

    const parsedBalance = parseFloat(balance);
    const openingBalance = Number.isFinite(parsedBalance) ? parsedBalance : 0;
    const parsedLimit = parseFloat(creditLimit);
    const limit = Number.isFinite(parsedLimit) ? parsedLimit : undefined;

    if (editing) {
      const payload: UpdateAccountInput = {
        name: name.trim(),
        type,
        color: editing.color,
        currency,
        isActive: editing.isActive ?? true,
      };
      if (type === 'credit') {
        payload.creditLimit = limit;
      }
      // balance is the stored opening balance; update only when the user
      // changed it (keep it stable otherwise so recompute stays consistent)
      if (editing.balance !== openingBalance) {
        payload.balance = openingBalance;
      }
      await updateAccount(editing.id, payload);
    } else {
      const payload: CreateAccountInput = {
        name: name.trim(),
        type,
        balance: openingBalance,
        currency,
      };
      if (type === 'credit') {
        payload.creditLimit = limit;
      }
      await createAccount(payload);
    }
    onClose();
  }, [balance, createAccount, creditLimit, currency, editing, name, onClose, type, updateAccount]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <View className="p-4 bg-card rounded-t-2xl border-t border-muted-foreground/10">
          <Text className="text-lg font-semibold mb-2">
            {editing ? 'Edit Account' : 'New Account'}
          </Text>

          <Text className="text-xs text-muted-foreground mb-1">Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            className="bg-card/90 rounded-md px-3 py-2 mb-3"
            placeholder="e.g. HDFC Savings"
          />

          <Text className="text-xs text-muted-foreground mb-1">Type</Text>
          <View className="flex-row flex-wrap gap-2 mb-3">
            {ACCOUNT_TYPES.map((t) => (
              <Pressable
                key={t}
                onPress={() => setType(t)}
                className={cn('px-3 py-2 rounded-md', type === t ? 'bg-primary' : 'bg-secondary')}
              >
                <Text className={type === t ? 'text-primary-foreground' : 'text-foreground'}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="text-xs text-muted-foreground mb-1">Currency</Text>
          <View className="flex-row flex-wrap gap-2 mb-3">
            {CURRENCIES.map((c) => (
              <Pressable
                key={c.code}
                onPress={() => setCurrency(c.code)}
                className={cn('px-3 py-2 rounded-md', currency === c.code ? 'bg-primary' : 'bg-secondary')}
              >
                <Text className={currency === c.code ? 'text-primary-foreground' : 'text-foreground'}>
                  {c.code}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="text-xs text-muted-foreground mb-1">
            Opening Balance {editing ? '(optional)' : ''}
          </Text>
          <TextInput
            value={balance}
            onChangeText={setBalance}
            keyboardType="decimal-pad"
            className="bg-card/90 rounded-md px-3 py-2 mb-3"
            placeholder="0.00"
          />

          {type === 'credit' && (
            <>
              <Text className="text-xs text-muted-foreground mb-1">Credit Limit (optional)</Text>
              <TextInput
                value={creditLimit}
                onChangeText={setCreditLimit}
                keyboardType="decimal-pad"
                className="bg-card/90 rounded-md px-3 py-2 mb-3"
                placeholder="e.g. 50000"
              />
            </>
          )}

          <View className="flex-row justify-end gap-2">
            <Button variant="ghost" onPress={onClose}>
              Cancel
            </Button>
            <Button onPress={handleSave} disabled={!name.trim()}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}