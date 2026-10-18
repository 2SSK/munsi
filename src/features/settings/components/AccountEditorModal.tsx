import React, { useCallback, useEffect, useState } from 'react';
import { contentColumnStyle } from '@/shared/components/layout/ContentColumn';
import {
  Alert,
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { cn } from '@/shared/utils/cn';
import { getColors } from '@/shared/theme';
import { DURATION, EASE_OUT_WORKLET } from '@/shared/theme/motion';
import { useTheme } from '@/providers';
import { CURRENCIES } from '@/features/settings/constants';
import type { Account } from '@/types';
import { useTranslation } from 'react-i18next';
import type { CreateAccountInput, UpdateAccountInput } from '@/features/personal/types';

const ACCOUNT_TYPES: Account['type'][] = [
  'cash',
  'bank',
  'credit',
  'wallet',
  'investment',
  'other',
];

const LABEL_CLASS =
  'px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground';
const INPUT_CLASS = 'font-sans bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground';

interface ChipProps {
  label: string;
  selected: boolean;
  mono?: boolean;
  onPress: () => void;
}

/** Selectable pill: secondary at rest, primary only when selected. */
function Chip({ label, selected, mono, onPress }: ChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        'h-9 md:h-11 px-4 rounded-full items-center justify-center',
        selected ? 'bg-primary' : 'bg-secondary',
      )}
    >
      <Text
        className={cn(
          'text-[14px] font-sans-medium',
          mono && 'font-mono',
          selected ? 'text-primary-foreground' : 'text-foreground',
        )}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: Account | null;
}

export default function AccountEditorModal({ visible, onClose, editing }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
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

  // The store applies create/update optimistically, so the sheet closes at
  // once and the write finishes in the background; on failure the store rolls
  // back and we tell the user.
  const handleSave = useCallback(() => {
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
        // isActive is owned by the row's switch; never re-send a stale copy.
      };
      if (type === 'credit') {
        payload.creditLimit = limit;
      }
      // balance is the stored opening balance; update only when the user
      // changed it (keep it stable otherwise so recompute stays consistent)
      if (editing.balance !== openingBalance) {
        payload.balance = openingBalance;
      }
      updateAccount(editing.id, payload).catch((error: unknown) => {
        console.error('[Accounts] Update failed:', error);
        Alert.alert(t('accounts.editor.saveFailedTitle'), t('accounts.editor.saveFailedBody'));
      });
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
      createAccount(payload).catch((error: unknown) => {
        console.error('[Accounts] Create failed:', error);
        Alert.alert(t('accounts.editor.createFailedTitle'), t('accounts.editor.createFailedBody'));
      });
    }
    onClose();
  }, [balance, createAccount, creditLimit, currency, editing, name, onClose, type, updateAccount, t]);

  const canSave = !!name.trim();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <Animated.View
          entering={SlideInDown.duration(DURATION.normal).easing(EASE_OUT_WORKLET)}
          className="bg-card rounded-t-3xl md:rounded-3xl border-t border-border md:border max-h-[90%]"
          style={[contentColumnStyle, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>
          <Text className="px-5 pt-1 pb-3 text-[17px] font-sans-semibold text-foreground">
            {editing ? t('accounts.editor.editTitle') : t('accounts.editor.newTitle')}
          </Text>

          <ScrollView
            className="shrink"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-5 gap-5 pb-2"
          >
            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('common.name')}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                className={INPUT_CLASS}
                placeholder={t('accounts.editor.namePlaceholder')}
                placeholderClassName="text-muted-foreground"
              />
            </View>

            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('common.type')}</Text>
              <View className="flex-row flex-wrap gap-2">
                {ACCOUNT_TYPES.map((option) => (
                  <Chip
                    key={option}
                    label={t(`accountTypes.${option}`)}
                    selected={type === option}
                    onPress={() => setType(option)}
                  />
                ))}
              </View>
            </View>

            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('accounts.editor.currency')}</Text>
              <View className="flex-row flex-wrap gap-2">
                {CURRENCIES.map((c) => (
                  <Chip
                    key={c.code}
                    label={c.code}
                    mono
                    selected={currency === c.code}
                    onPress={() => setCurrency(c.code)}
                  />
                ))}
              </View>
            </View>

            <View className="gap-2">
              <Text className={LABEL_CLASS}>
                {editing
                  ? t('accounts.editor.openingBalanceOptional')
                  : t('accounts.editor.openingBalance')}
              </Text>
              <TextInput
                value={balance}
                onChangeText={setBalance}
                keyboardType="decimal-pad"
                className={cn(INPUT_CLASS, 'font-mono')}
                placeholder="0.00"
                placeholderClassName="text-muted-foreground"
              />
            </View>

            {type === 'credit' && (
              <View className="gap-2">
                <Text className={LABEL_CLASS}>{t('accounts.editor.creditLimit')}</Text>
                <TextInput
                  value={creditLimit}
                  onChangeText={setCreditLimit}
                  keyboardType="decimal-pad"
                  className={cn(INPUT_CLASS, 'font-mono')}
                  placeholder={t('accounts.editor.creditLimitPlaceholder')}
                  placeholderClassName="text-muted-foreground"
                />
              </View>
            )}
          </ScrollView>

          <View className="flex-row gap-3 px-5 pt-4">
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="flex-1 bg-secondary rounded-full h-12 items-center justify-center"
            >
              <Text className="text-[15px] font-sans-semibold text-foreground">{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSave}
              disabled={!canSave}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSave }}
              className={cn(
                'flex-1 bg-primary rounded-full h-12 items-center justify-center',
                !canSave && 'opacity-50',
              )}
            >
              <Text className="text-[15px] font-sans-semibold text-primary-foreground">
                {editing ? t('common.save') : t('common.create')}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
