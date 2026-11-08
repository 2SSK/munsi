import { View, Text, Pressable } from 'react-native';
import { ArrowLeftRight, Tag, type LucideIcon } from 'lucide-react-native';
import type { Transaction } from '@/types';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils';
import { useTranslation } from 'react-i18next';

/** The category as the store resolves it (icon component + hex colour). */
export interface RowCategory {
  name: string;
  icon?: LucideIcon | null;
  color?: string | null;
}

interface TransactionRowProps {
  transaction: Transaction;
  /** Resolved from transaction.category (an id); omit when unknown. */
  category?: RowCategory;
  /** Parent of `category` when it is a subcategory. */
  parentName?: string;
  /** Transfers: the other leg's account name. */
  counterpartAccount?: string;
  formatAmount: (value: number) => string;
  onPress?: () => void;
}

/**
 * One transaction in a list. Income green with "+", expense red with "-",
 * a transfer neutral (primary) and shown once as "From → To".
 */
export function TransactionRow({
  transaction,
  category,
  parentName,
  counterpartAccount,
  formatAmount,
  onPress,
}: TransactionRowProps) {
  const { t } = useTranslation();
  const isTransfer = transaction.type === 'transfer';
  const categoryLabel = category
    ? parentName
      ? `${parentName} › ${category.name}`
      : category.name
    : undefined;

  const title =
    transaction.description ||
    (isTransfer ? t('transaction.transfer') : categoryLabel) ||
    t('transaction.untitled');
  const subtitle = isTransfer
    ? transaction.transferDirection === 'in'
      ? `${counterpartAccount ?? '…'} → ${transaction.account}`
      : `${transaction.account} → ${counterpartAccount ?? '…'}`
    : [categoryLabel, transaction.account].filter(Boolean).join(' · ');

  const tint = !isTransfer && category?.color ? category.color : undefined;
  const RowIcon: LucideIcon = isTransfer ? ArrowLeftRight : category?.icon ?? Tag;

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 w-full px-5 py-3.5 active:bg-foreground/[0.03]"
    >
      <View
        className="w-10 h-10 rounded-xl items-center justify-center bg-secondary"
        style={tint ? { backgroundColor: `${tint}26` } : undefined}
      >
        <Icon
          as={RowIcon}
          size={18}
          color={tint}
          className={tint ? undefined : isTransfer ? 'text-primary' : 'text-secondary-foreground'}
        />
      </View>

      <View className="flex-1">
        <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="font-sans text-[13px] text-muted-foreground" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      <Text
        className={cn(
          'font-mono text-[15px] tabular-nums',
          transaction.type === 'income' && 'text-success',
          transaction.type === 'expense' && 'text-expense',
          isTransfer && 'text-primary',
        )}
      >
        {transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '-' : ''}
        {formatAmount(Math.abs(transaction.amount))}
      </Text>
    </Pressable>
  );
}
