import { View, Text, Pressable } from 'react-native';
import { 
  Utensils, 
  ShoppingBag, 
  Car, 
  Coffee, 
  Home, 
  Smartphone, 
  Plane, 
  Heart,
  DollarSign,
  ArrowDownLeft,
  ArrowUpRight,
  MoreHorizontal
} from 'lucide-react-native';
import type { Transaction } from '@/types';
import { Icon } from '@/components/ui/icon';
import { formatCurrency } from '@/shared/utils';

interface TransactionRowProps {
  transaction: Transaction;
  onPress?: () => void;
}

const categoryIcons: Record<string, any> = {
  food: Utensils,
  shopping: ShoppingBag,
  transport: Car,
  coffee: Coffee,
  home: Home,
  tech: Smartphone,
  travel: Plane,
  health: Heart,
  salary: DollarSign,
  transfer: ArrowDownLeft,
  other: MoreHorizontal,
};

// Map categories to color styles
// Using safe colors that likely exist in standard tailwind, or fallbacks
const categoryStyles: Record<string, { bg: string, text: string }> = {
  food: { bg: 'bg-orange-500/10', text: 'text-orange-600 dark:text-orange-400' },
  shopping: { bg: 'bg-pink-500/10', text: 'text-pink-600 dark:text-pink-400' },
  transport: { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400' },
  coffee: { bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400' },
  home: { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400' },
  tech: { bg: 'bg-violet-500/10', text: 'text-violet-600 dark:text-violet-400' },
  travel: { bg: 'bg-cyan-500/10', text: 'text-cyan-600 dark:text-cyan-400' },
  health: { bg: 'bg-rose-500/10', text: 'text-rose-600 dark:text-rose-400' },
  salary: { bg: 'bg-green-500/10', text: 'text-green-600 dark:text-green-400' },
  transfer: { bg: 'bg-indigo-500/10', text: 'text-indigo-600 dark:text-indigo-400' },
  other: { bg: 'bg-muted', text: 'text-muted-foreground' },
};

export function TransactionRow({ transaction, onPress }: TransactionRowProps) {
  const CategoryIcon = categoryIcons[transaction.category] || MoreHorizontal;
  const styles = categoryStyles[transaction.category] || categoryStyles.other;
  
  const formattedAmount = formatCurrency(Math.abs(transaction.amount));

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 w-full px-5 py-3.5 active:bg-foreground/[0.03]"
    >
      {/* Category Icon */}
      <View className={`w-10 h-10 rounded-xl items-center justify-center ${styles.bg}`}>
        <Icon as={CategoryIcon} size={18} className={styles.text} />
      </View>
      
      {/* Details */}
      <View className="flex-1">
        <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
          {transaction.description}
        </Text>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          {transaction.account}
        </Text>
      </View>
      
      {/* Amount */}
      <View>
        {/* Only income carries colour; expenses read as plain text. */}
        <Text className={`font-mono text-[15px] tabular-nums ${
          transaction.type === 'income' ? 'text-success' : 'text-foreground'
        }`}>
          {transaction.type === 'income' ? '+' : '-'}{formattedAmount}
        </Text>
      </View>
    </Pressable>
  );
}
