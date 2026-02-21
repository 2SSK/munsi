import { View, Text, TouchableOpacity } from "react-native";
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
  MoreHorizontal,
} from "lucide-react-native";
import { formatCurrency } from "@/shared/utils";
import type { Transaction } from "@/types";
import { Icon } from "@/components/ui/icon";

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

const categoryBgColors: Record<string, string> = {
  food: "bg-orange-500/15",
  shopping: "bg-pink-500/15",
  transport: "bg-blue-500/15",
  coffee: "bg-amber-500/15",
  home: "bg-emerald-500/15",
  tech: "bg-violet-500/15",
  travel: "bg-cyan-500/15",
  health: "bg-rose-500/15",
  salary: "bg-green-500/15",
  transfer: "bg-indigo-500/15",
  other: "bg-muted",
};

const categoryTextColors: Record<string, string> = {
  food: "text-orange-600 dark:text-orange-400",
  shopping: "text-pink-600 dark:text-pink-400",
  transport: "text-blue-600 dark:text-blue-400",
  coffee: "text-amber-600 dark:text-amber-400",
  home: "text-emerald-600 dark:text-emerald-400",
  tech: "text-violet-600 dark:text-violet-400",
  travel: "text-cyan-600 dark:text-cyan-400",
  health: "text-rose-600 dark:text-rose-400",
  salary: "text-green-600 dark:text-green-400",
  transfer: "text-indigo-600 dark:text-indigo-400",
  other: "text-muted-foreground",
};

export function TransactionRow({ transaction, onPress }: TransactionRowProps) {
  const CategoryIcon = categoryIcons[transaction.category] || MoreHorizontal;
  const bgColor = categoryBgColors[transaction.category] || categoryBgColors.other;
  const textColor = categoryTextColors[transaction.category] || categoryTextColors.other;

  const formattedAmount = formatCurrency(Math.abs(transaction.amount));

  return (
    <TouchableOpacity
      onPress={onPress}
      className="flex-row items-center px-4 py-3 active:bg-muted/50"
      activeOpacity={0.7}
    >
      {/* Category Icon */}
      <View className={`w-11 h-11 rounded-xl items-center justify-center ${bgColor}`}>
        <Icon as={CategoryIcon} size={20} className={textColor} />
      </View>

      {/* Details */}
      <View className="flex-1 ml-3">
        <Text className="font-medium text-foreground text-base" numberOfLines={1}>
          {transaction.description}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {transaction.account}
        </Text>
      </View>

      {/* Amount */}
      <View className="ml-3">
        <Text
          className={`font-semibold text-base ${
            transaction.type === "income" ? "text-success" : "text-expense"
          }`}
        >
          {transaction.type === "income" ? "+" : "-"}
          {formattedAmount}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
