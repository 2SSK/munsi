/**
 * Create Transaction Screen
 *
 * Full-screen modal for creating transactions (expense, income, transfer).
 * Provides form input for amount, date/time, category, account, and attachments.
 *
 * @module app/create-transaction
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { format, isToday, isYesterday } from "date-fns";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Tag,
} from "lucide-react-native";

import { cn } from "@/shared/utils/cn";
import { formatCurrency } from "@/shared/utils";
import { SettingsHeader } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/providers/ThemeProvider";
import { useTransactionForm } from "@/features/personal/hooks/useTransactionForm";
import { usePersonalStore } from "@/features/personal/stores/personalStore";
import { useCurrency } from "@/features/settings";
import type {
  CategoryWithIcon,
  PersonalState,
} from "@/features/personal/stores/personalStore";
import type { TransactionFormType } from "@/features/personal/types/transactionForm";

// ==========================================
// Constants & Helpers
// ==========================================

const TYPE_TINTS: Record<TransactionFormType, string> = {
  expense: "rgba(239,68,68,0.08)",
  income: "rgba(34,197,94,0.08)",
  transfer: "rgba(59,130,246,0.08)",
};

const TYPE_COLORS: Record<TransactionFormType, string> = {
  expense: "#ef4444",
  income: "#16a34a",
  transfer: "#2563eb",
};

const STORAGE_KEYS = {
  lastType: "munsi:last-transaction-type",
  lastCategory: "munsi:last-transaction-category",
};

const MAX_ATTACHMENTS = 5;
const SECTION_SPACING = 24;
const FOOTER_HEIGHT = 72; // approximate footer height (button + padding)

interface AmountHeroHandle {
  focus: () => void;
  shake: () => void;
}

interface AmountHeroSectionProps {
  value: string;
  type: TransactionFormType;
  onChange: (value: string) => void;
  onSubmitEditing: () => void;
  error?: string;
  currencyFormatter: Intl.NumberFormat;
}

const AmountHeroSection = React.forwardRef<
  AmountHeroHandle,
  AmountHeroSectionProps
>(
  (
    { value, type, onChange, onSubmitEditing, error, currencyFormatter },
    ref,
  ) => {
    const inputRef = useRef<TextInput>(null);
    const scale = useSharedValue(1);
    const translateX = useSharedValue(0);

    useEffect(() => {
      scale.value = withSequence(
        withTiming(1.03, { duration: 150 }),
        withTiming(1, { duration: 150 }),
      );
    }, [value, scale]);

    useEffect(() => {
      translateX.value = 0;
    }, [translateX]);

    React.useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      shake: () => {
        translateX.value = withSequence(
          withTiming(-8, { duration: 60 }),
          withTiming(8, { duration: 60 }),
          withTiming(-4, { duration: 50 }),
          withTiming(0, { duration: 40 }),
        );
      },
    }));

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }, { translateX: translateX.value }],
    }));

    const formattedValue = useMemo(() => {
      if (!value) return "0.00";
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return "0.00";
      return currencyFormatter.format(parsed);
    }, [currencyFormatter, value]);

    const handlePress = useCallback(() => {
      inputRef.current?.focus();
    }, []);

    return (
      <View className="rounded-2xl bg-card/95 dark:bg-gray-900/80 px-6 py-7 items-center">
        <Pressable
          onPress={handlePress}
          accessibilityRole="button"
          className="items-center w-full"
        >
          <Animated.Text
            style={[
              styles.amountText,
              { color: TYPE_COLORS[type] },
              animatedStyle,
            ]}
            accessibilityLabel="Transaction amount"
            accessibilityValue={{ text: formattedValue }}
          >
            {formattedValue}
          </Animated.Text>
          <Text className="text-muted-foreground mt-2">Amount</Text>
        </Pressable>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          returnKeyType="next"
          onSubmitEditing={onSubmitEditing}
          placeholder="0.00"
          placeholderTextColor="rgba(148,163,184,0.5)"
          style={styles.hiddenInput}
        />
        {error ? (
          <Text className="text-destructive text-xs mt-3">{error}</Text>
        ) : null}
      </View>
    );
  },
);

AmountHeroSection.displayName = "AmountHeroSection";

interface TypeSelectorProps {
  value: TransactionFormType;
  onChange: (type: TransactionFormType) => void;
}

function TypeSelector({ value, onChange }: TypeSelectorProps) {
  const animatedStyle = useAnimatedStyle(
    () => ({
      backgroundColor: TYPE_TINTS[value],
    }),
    [value],
  );

  const handlePress = useCallback(
    (next: TransactionFormType) => {
      if (next === value) return;
      Haptics.selectionAsync().catch(() => undefined);
      onChange(next);
    },
    [onChange, value],
  );

  const options = [
    { key: "expense", label: "Expense" },
    { key: "income", label: "Income" },
    { key: "transfer", label: "Transfer" },
  ] as const;

  // Note: Using style prop instead of className inside Animated.View to avoid
  // NativeWind v4 + Expo Router navigation context race condition.
  // @see https://github.com/nativewind/nativewind/issues/1432
  return (
    <Animated.View style={[styles.typeSelector, animatedStyle]}>
      {options.map((option) => {
        const isSelected = value === option.key;
        return (
          <Pressable
            key={option.key}
            onPress={() => handlePress(option.key)}
            style={[
              styles.typeSelectorButton,
              isSelected && styles.typeSelectorButtonActive,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
          >
            <Text
              style={[
                styles.typeSelectorText,
                isSelected
                  ? styles.typeSelectorTextActive
                  : styles.typeSelectorTextInactive,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

interface CategorySelectorProps {
  categories: CategoryWithIcon[];
  recent: CategoryWithIcon[];
  value: string | null;
  onChange: (id: string) => void;
  type?: 'expense' | 'income';
  error?: string;
  showErrors: boolean;
}

interface GroupedCategory {
  parent: CategoryWithIcon;
  children: CategoryWithIcon[];
}

function CategorySelector({
  categories,
  recent,
  value,
  onChange,
  type,
  error,
  showErrors,
}: CategorySelectorProps) {
  // Filter by transaction type when provided (transfers have no categories)
  const filteredCategories = useMemo(
    () => (type ? categories.filter((c) => c.type === type) : categories),
    [categories, type],
  );

  const filteredRecent = useMemo(
    () => (type ? recent.filter((c) => c.type === type) : recent),
    [recent, type],
  );

  const idMap = useMemo(
    () => new Map(filteredCategories.map((c) => [c.id, c])),
    [filteredCategories],
  );

  // Group categories: parents with their children, plus standalone categories
  const { grouped, standalone } = useMemo(() => {
    const parents = filteredCategories.filter((c) => !c.parentId);
    const childrenMap = new Map<string, CategoryWithIcon[]>();

    // Group children by parent
    filteredCategories.forEach((c) => {
      if (c.parentId) {
        const existing = childrenMap.get(c.parentId) || [];
        existing.push(c);
        childrenMap.set(c.parentId, existing);
      }
    });

    // Parents that have children become groups
    const grouped: GroupedCategory[] = [];
    const standalone: CategoryWithIcon[] = [];

    parents.forEach((parent) => {
      const children = childrenMap.get(parent.id) || [];
      if (children.length > 0) {
        grouped.push({ parent, children });
      } else {
        standalone.push(parent);
      }
    });

    return { grouped, standalone };
  }, [filteredCategories]);

  const handleSelect = useCallback(
    (id: string) => {
      Haptics.selectionAsync().catch(() => undefined);
      onChange(id);
    },
    [onChange],
  );

  const renderChip = useCallback((category: CategoryWithIcon, showParent = false) => {
    const IconComponent = category.icon;
    const selected = category.id === value;
    const parentName = category.parentId ? idMap.get(category.parentId as string)?.name : null;
    const label = showParent && parentName ? `${parentName}: ${category.name}` : category.name;
    return (
      <Pressable
        key={category.id}
        onPress={() => handleSelect(category.id)}
        className={cn(
          "px-4 py-2 mr-3 rounded-2xl flex-row items-center gap-2",
          selected ? "bg-primary" : "bg-secondary",
        )}
      >
        {IconComponent ? (
          <Icon
            as={IconComponent}
            size={18}
            className={
              selected ? "text-primary-foreground" : "text-muted-foreground"
            }
          />
        ) : null}
        <Text
          className={
            selected
              ? "text-primary-foreground font-semibold"
              : "text-foreground"
          }
        >
          {label}
        </Text>
      </Pressable>
    );
  }, [value, idMap, handleSelect]);

  return (
    <View>
      {/* Recent categories */}
      <View className="mb-3">
        <Text className="text-sm text-muted-foreground mb-2">Recent</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalGap}
        >
          {filteredRecent.length === 0 ? (
            <Text className="text-muted-foreground text-xs">
              No recent categories yet
            </Text>
          ) : (
            filteredRecent.map((c) => renderChip(c, true))
          )}
        </ScrollView>
      </View>

      {/* Grouped categories (parent + children) */}
      {grouped.map(({ parent, children }) => (
        <View key={parent.id} className="mb-3">
          <Text className="text-sm text-muted-foreground mb-2">{parent.name}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalGap}
          >
            {children.map((c) => renderChip(c, false))}
          </ScrollView>
        </View>
      ))}

      {/* Standalone categories (no children) */}
      {standalone.length > 0 && (
        <View>
          <Text className="text-sm text-muted-foreground mb-2">
            {grouped.length > 0 ? 'Other' : 'All Categories'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalGap}
          >
            {standalone.map((c) => renderChip(c, false))}
          </ScrollView>
        </View>
      )}

      {/* Empty state */}
      {filteredCategories.length === 0 && (
        <Text className="text-muted-foreground text-xs">
          No categories yet. Tap "Manage" to add some.
        </Text>
      )}

      {showErrors && error ? (
        <Text className="text-destructive text-xs mt-2">{error}</Text>
      ) : null}
    </View>
  );
}

interface Account {
  id: string;
  name: string;
  balance: number;
  type: string;
}

interface AccountSelectorProps {
  accounts: PersonalState["accounts"];
  selectedId: string | null;
  onSelect: (id: string) => void;
  error?: string;
  showErrors: boolean;
}

const AccountPills = React.memo(
  ({ accounts, selectedId, onSelect }: AccountSelectorProps) => (
    <FlatList
      horizontal
      data={accounts}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.horizontalGap}
      renderItem={({ item }) => {
        const selected = item.id === selectedId;
        return (
          <Pressable
            onPress={() => onSelect(item.id)}
            className={cn(
              "px-4 py-3 rounded-2xl border min-w-[140px] bg-card/90",
              selected ? "border-primary" : "border-transparent",
            )}
          >
            <Text
              className={cn(
                "font-semibold",
                selected ? "text-primary" : "text-foreground",
              )}
            >
              {item.name}
            </Text>
            <Text className="text-xs text-muted-foreground mt-1">
              {formatCurrency(item.balance)}
            </Text>
          </Pressable>
        );
      }}
    />
  ),
);

AccountPills.displayName = "AccountPills";

interface TransferAccountSelectorsProps {
  accounts: PersonalState["accounts"];
  fromId: string | null;
  toId: string | null;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  onSwap: () => void;
  errors: { from?: string; to?: string; same?: string };
  showErrors: boolean;
}

function TransferAccountSelectors({
  accounts,
  fromId,
  toId,
  onChangeFrom,
  onChangeTo,
  onSwap,
  errors,
  showErrors,
}: TransferAccountSelectorsProps) {
  const swapRotation = useSharedValue(0);
  const rotationStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${swapRotation.value}deg` }],
  }));

  const handleSwapPress = useCallback(() => {
    swapRotation.value = swapRotation.value + 180;
    onSwap();
  }, [onSwap, swapRotation]);

  return (
    <View>
      <Text className="text-sm text-muted-foreground mb-2">From Account</Text>
      <AccountPills
        accounts={accounts}
        selectedId={fromId}
        onSelect={onChangeFrom}
        error={undefined}
        showErrors={false}
      />
      {showErrors && errors.from ? (
        <Text className="text-destructive text-xs mt-2">{errors.from}</Text>
      ) : null}
      <View className="flex-row items-center justify-center my-4">
        <Animated.View style={rotationStyle}>
          <Pressable
            onPress={handleSwapPress}
            className="p-3 rounded-full bg-secondary"
            accessibilityLabel="Swap accounts"
          >
            <Icon as={RefreshCw} size={18} className="text-foreground" />
          </Pressable>
        </Animated.View>
      </View>
      <Text className="text-sm text-muted-foreground mb-2">To Account</Text>
      <AccountPills
        accounts={accounts}
        selectedId={toId}
        onSelect={onChangeTo}
        error={undefined}
        showErrors={false}
      />
      {showErrors && errors.to ? (
        <Text className="text-destructive text-xs mt-2">{errors.to}</Text>
      ) : null}
      {showErrors && errors.same ? (
        <Text className="text-destructive text-xs mt-2">{errors.same}</Text>
      ) : null}
    </View>
  );
}

interface DateRowProps {
  date: Date;
  time: Date;
  onDateChange: (date: Date) => void;
  onTimeChange: (time: Date) => void;
}

function DateRow({ date, time, onDateChange, onTimeChange }: DateRowProps) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const dateLabel = useMemo(() => {
    const combined = new Date(date);
    combined.setHours(time.getHours());
    combined.setMinutes(time.getMinutes());
    const timePart = format(combined, "hh:mm a");
    if (isToday(combined)) return `Today, ${timePart}`;
    if (isYesterday(combined)) return `Yesterday, ${timePart}`;
    return `${format(combined, "MMM d")}, ${timePart}`;
  }, [date, time]);

  const openSheet = useCallback(() => {
    const handleSelection = (index: number) => {
      switch (index) {
        case 1:
          setShowDatePicker(true);
          break;
        case 2:
          setShowTimePicker(true);
          break;
        case 3: {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          yesterday.setHours(time.getHours());
          yesterday.setMinutes(time.getMinutes());
          onDateChange(yesterday);
          break;
        }
        default:
          break;
      }
    };

    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Cancel", "Pick Date", "Pick Time", "Yesterday"],
          cancelButtonIndex: 0,
        },
        handleSelection,
      );
    } else {
      Alert.alert("Change date/time", undefined, [
        { text: "Pick Date", onPress: () => setShowDatePicker(true) },
        { text: "Pick Time", onPress: () => setShowTimePicker(true) },
        { text: "Yesterday", onPress: () => handleSelection(3) },
        { text: "Cancel", style: "cancel" },
      ]);
    }
  }, [onDateChange, time]);

  return (
    <>
      <Pressable
        onPress={openSheet}
        onLongPress={openSheet}
        className="flex-row items-center justify-between rounded-2xl bg-card/95 px-4 py-3"
      >
        <View className="flex-row items-center gap-3">
          <Icon as={Calendar} size={18} className="text-muted-foreground" />
          <Text className="text-foreground font-semibold">{dateLabel}</Text>
        </View>
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      </Pressable>
      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="date"
        date={date}
        onConfirm={(selected) => {
          setShowDatePicker(false);
          onDateChange(selected);
        }}
        onCancel={() => setShowDatePicker(false)}
      />
      <DateTimePickerModal
        isVisible={showTimePicker}
        mode="time"
        date={time}
        onConfirm={(selected) => {
          setShowTimePicker(false);
          onTimeChange(selected);
        }}
        onCancel={() => setShowTimePicker(false)}
      />
    </>
  );
}

interface DescriptionRowProps {
  value: string;
  onChange: (value: string) => void;
  inputRef: React.RefObject<TextInput>;
  suggestedCategory?: CategoryWithIcon | null;
  onAcceptSuggestion: () => void;
}

function DescriptionRow({
  value,
  onChange,
  inputRef,
  suggestedCategory,
  onAcceptSuggestion,
}: DescriptionRowProps) {
  return (
    <View>
      <View className="flex-row items-center rounded-2xl bg-card/95 px-4 py-3 gap-3">
        <Icon as={Tag} size={18} className="text-muted-foreground" />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChange}
          placeholder="What did you purchase?"
          placeholderTextColor="rgba(148,163,184,0.7)"
          className="flex-1 text-base text-foreground"
          returnKeyType="done"
        />
      </View>
      {suggestedCategory ? (
        <View className="flex-row items-center mt-2">
          <Text className="text-xs text-muted-foreground mr-2">
            Suggested category:
          </Text>
          <Pressable
            onPress={onAcceptSuggestion}
            className="px-2 py-1 bg-primary/10 rounded-full"
          >
            <Text className="text-primary text-xs font-semibold">
              {suggestedCategory.name}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

interface AttachmentsSectionProps {
  attachments: string[];
  onPickImage: () => Promise<void>;
  onTakePhoto: () => Promise<void>;
  onRemove: (uri: string) => void;
  onPreview: (uri: string) => void;
}

function AttachmentsSection({
  attachments,
  onPickImage,
  onTakePhoto,
  onRemove,
  onPreview,
}: AttachmentsSectionProps) {
  const data = useMemo(() => ["add", ...attachments], [attachments]);

  const handleAddPress = useCallback(() => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Cancel", "Add from Library", "Take Photo"],
          cancelButtonIndex: 0,
        },
        (index) => {
          if (index === 1) onPickImage();
          if (index === 2) onTakePhoto();
        },
      );
    } else {
      Alert.alert("Add attachment", undefined, [
        { text: "Choose Photo", onPress: onPickImage },
        { text: "Take Photo", onPress: onTakePhoto },
        { text: "Cancel", style: "cancel" },
      ]);
    }
  }, [onPickImage, onTakePhoto]);

  const renderItem = ({ item }: { item: string }) => {
    if (item === "add") {
      if (attachments.length >= MAX_ATTACHMENTS) return null;
      return (
        <Pressable
          onPress={handleAddPress}
          className="w-24 h-24 rounded-2xl border border-dashed border-muted-foreground/40 items-center justify-center bg-card/60"
        >
          <Icon as={ImageIcon} size={20} className="text-muted-foreground" />
          <Text className="text-xs text-muted-foreground mt-1">Add</Text>
        </Pressable>
      );
    }

    return (
      <Pressable
        onPress={() => onPreview(item)}
        onLongPress={() => onRemove(item)}
        className="w-24 h-24 rounded-2xl overflow-hidden"
      >
        <Image
          source={{ uri: item }}
          className="w-full h-full"
          resizeMode="cover"
        />
      </Pressable>
    );
  };

  return (
    <View>
      <View className="flex-row justify-between mb-2">
        <Text className="text-sm text-muted-foreground">Attachments</Text>
        <Text className="text-xs text-muted-foreground">
          {attachments.length}/{MAX_ATTACHMENTS}
        </Text>
      </View>
      <FlatList
        data={data}
        horizontal
        keyExtractor={(item, index) => `${item}-${index}`}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalGap}
        renderItem={renderItem}
      />
    </View>
  );
}

// ==========================================
// Main Screen Component
// ==========================================

export default function CreateTransactionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();

  // Edit mode: when a transactionId is provided we prefill the form and
  // submit an update (and expose a Delete action) instead of creating.
  const { transactionId } = useLocalSearchParams<{ transactionId?: string }>();
  const isEditing = !!transactionId;

  const accounts = usePersonalStore((state) => state.accounts);
  const categories = usePersonalStore((state) => state.categories);
  const transactions = usePersonalStore((state) => state.transactions);
  const fetchAccounts = usePersonalStore((state) => state.fetchAccounts);
  const fetchCategories = usePersonalStore((state) => state.fetchCategories);
  const deleteTransaction = usePersonalStore((state) => state.deleteTransaction);

  const {
    formState,
    errors,
    isValid,
    setType,
    setAmount,
    setDate,
    setTime,
    setCategory,
    setDescription,
    setAccount,
    setFromAccount,
    setToAccount,
    initializeForm,
    pickImage,
    takePhoto,
    removeAttachment,
    handleSubmit,
  } = useTransactionForm(undefined, {
    transactionId: isEditing ? transactionId : null,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [suggestedCategory, setSuggestedCategory] =
    useState<CategoryWithIcon | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const amountHeroRef = useRef<AmountHeroHandle>(null);
  const descriptionInputRef = useRef<TextInput>(null!);

  const { currency } = useCurrency();

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }),
    [currency],
  );

  useEffect(() => {
    fetchAccounts();
    fetchCategories();
  }, [fetchAccounts, fetchCategories]);

  // Ensure categories are refreshed when the screen gains focus (e.g., after returning from Settings)
  useFocusEffect(
    useCallback(() => {
      fetchCategories().catch(() => undefined);
    }, [fetchCategories]),
  );

  // Edit mode: prefill the form from the existing transaction in the store.
  // Runs once per transactionId (not on every focus) to avoid resetting
  // user edits when returning to the screen.
  const hasInitializedEdit = useRef(false);
  useEffect(() => {
    if (!isEditing || !transactionId || hasInitializedEdit.current) return;

    const existing = usePersonalStore
      .getState()
      .transactions.find((t) => t.id === transactionId);
    if (!existing) {
      Alert.alert(
        "Transaction not found",
        "It may have been deleted.",
        [{ text: "OK", onPress: () => router.back() }],
      );
      return;
    }

    const date = new Date(existing.date);
    hasInitializedEdit.current = true;
    initializeForm({
      type: existing.type,
      amount: String(existing.amount),
      date,
      time: date,
      categoryId: existing.category ?? null,
      description: existing.description ?? "",
      accountId: existing.account || null,
    });
  }, [initializeForm, isEditing, router, transactionId]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.lastType)
      .then((stored) => {
        if (!stored) return;
        if (["expense", "income", "transfer"].includes(stored)) {
          setType(stored as TransactionFormType);
        }
      })
      .catch(() => undefined);
  }, [setType]);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.lastType, formState.type).catch(
      () => undefined,
    );
  }, [formState.type]);

  const mostUsedAccountId = useMemo(() => {
    if (!transactions.length) return accounts[0]?.id ?? null;
    const counts: Record<string, number> = {};
    transactions.forEach((tx) => {
      if (!tx.account) return;
      counts[tx.account] = (counts[tx.account] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] ?? accounts[0]?.id ?? null;
  }, [accounts, transactions]);

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const recentCategories = useMemo(() => {
    const seen: CategoryWithIcon[] = [];
    for (const tx of transactions) {
      if (!tx.category) continue;
      const match = categoryMap.get(tx.category);
      if (match && !seen.some((item) => item.id === match.id)) {
        seen.push(match);
      }
      if (seen.length === 3) break;
    }
    return seen;
  }, [categoryMap, transactions]);

  useEffect(() => {
    if (isEditing) return; // Edit mode prefills the account already
    if (!accounts.length) return;
    if (formState.type === "transfer") {
      if (!formState.fromAccountId) {
        setFromAccount(mostUsedAccountId ?? accounts[0].id);
      }
      if (!formState.toAccountId) {
        const alternative =
          accounts.find((acc) => acc.id !== formState.fromAccountId)?.id ??
          accounts[0].id;
        setToAccount(alternative);
      }
    } else if (!formState.accountId) {
      setAccount(mostUsedAccountId ?? accounts[0].id);
    }
  }, [
    accounts,
    formState.accountId,
    formState.fromAccountId,
    formState.toAccountId,
    formState.type,
    isEditing,
    mostUsedAccountId,
    setAccount,
    setFromAccount,
    setToAccount,
  ]);

  useEffect(() => {
    if (formState.type === "transfer") {
      setSuggestedCategory(null);
      return;
    }
    if (!formState.description) {
      setSuggestedCategory(null);
      return;
    }
    const normalized = formState.description.toLowerCase();
    const match = categories.find(
      (category) =>
        category.type === formState.type &&
        normalized.includes(category.name.toLowerCase()),
    );
    if (match) {
      setSuggestedCategory(match);
      if (!formState.categoryId) {
        setCategory(match.id);
      }
    } else {
      setSuggestedCategory(null);
    }
  }, [
    categories,
    formState.categoryId,
    formState.description,
    formState.type,
    setCategory,
  ]);

  const handleTypeChange = useCallback(
    (next: TransactionFormType) => {
      setHasAttemptedSubmit(false);
      setType(next);
      if (next === "transfer") {
        setCategory(null);
      } else if (!formState.categoryId) {
        const stored = recentCategories.find(
          (cat) => cat.id === formState.categoryId,
        );
        if (stored) {
          setCategory(stored.id);
        }
      }
    },
    [formState.categoryId, recentCategories, setCategory, setType],
  );

  const handleSwapAccounts = useCallback(() => {
    if (!formState.fromAccountId || !formState.toAccountId) return;
    Haptics.selectionAsync().catch(() => undefined);
    const nextFrom = formState.toAccountId;
    const nextTo = formState.fromAccountId;
    setFromAccount(nextFrom);
    setToAccount(nextTo);
  }, [
    formState.fromAccountId,
    formState.toAccountId,
    setFromAccount,
    setToAccount,
  ]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    setHasAttemptedSubmit(true);

    if (!isValid) {
      if (errors.amount) {
        amountHeroRef.current?.shake();
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => undefined,
      );
      return;
    }

    setIsSaving(true);
    const success = await handleSubmit();
    setIsSaving(false);

    if (success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      router.back();
    }
  }, [errors.amount, handleSubmit, isSaving, isValid, router]);

  const headerTitle = useMemo(() => {
    if (isEditing) {
      switch (formState.type) {
        case "income":
          return "Edit Income";
        case "transfer":
          return "Edit Transfer";
        default:
          return "Edit Expense";
      }
    }
    switch (formState.type) {
      case "expense":
        return "Add Expense";
      case "income":
        return "Add Income";
      case "transfer":
        return "Transfer Funds";
      default:
        return "New Transaction";
    }
  }, [formState.type, isEditing]);

  const ctaLabel = useMemo(() => {
    if (isEditing) return "Save Changes";
    switch (formState.type) {
      case "expense":
        return "Add Expense";
      case "income":
        return "Add Income";
      case "transfer":
        return "Transfer Funds";
      default:
        return "Save Transaction";
    }
  }, [formState.type, isEditing]);

  const handleClose = useCallback(() => {
    if (formState.amount || formState.description) {
      Alert.alert("Discard changes?", "You have unsaved edits.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => router.back(),
        },
      ]);
      return;
    }
    router.back();
  }, [formState.amount, formState.description, router]);

  const handleDelete = useCallback(() => {
    if (!transactionId) return;
    Alert.alert("Delete transaction?", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteTransaction(transactionId)
            .then(() => router.back())
            .catch((error) => {
              console.error("[CreateTransaction] Delete failed:", error);
              Alert.alert(
                "Error",
                error instanceof Error
                  ? error.message
                  : "Failed to delete transaction",
              );
            });
        },
      },
    ]);
  }, [deleteTransaction, router, transactionId]);

  const amountErrorVisible = !!errors.amount && hasAttemptedSubmit;
  const categoryErrorVisible = !!errors.categoryId && hasAttemptedSubmit;
  const accountErrorVisible =
    (!!errors.accountId ||
      !!errors.sameAccount ||
      !!errors.fromAccountId ||
      !!errors.toAccountId) &&
    hasAttemptedSubmit;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
        <SettingsHeader
          title={headerTitle}
          rightElement={
            <Pressable
              onPress={handleSave}
              disabled={!isValid || isSaving}
              className={cn(
                "px-4 py-1.5 rounded-full active:opacity-90",
                isValid ? "bg-primary" : "bg-transparent",
                (!isValid || isSaving) && "opacity-50",
              )}
              accessibilityState={{ disabled: !isValid || isSaving }}
            >
              <Text className="text-primary-foreground font-semibold text-sm">
                {ctaLabel}
              </Text>
            </Pressable>
          }
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            contentContainerStyle={{
              paddingTop: insets.top - 30,
              paddingHorizontal: 24,
              // ensure scrollable content isn't hidden behind the footer
              paddingBottom: insets.bottom + FOOTER_HEIGHT,
              gap: SECTION_SPACING,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {isEditing ? (
              <View className="flex-row items-center justify-center gap-2 py-3">
                <View
                  className={cn(
                    "px-4 py-1.5 rounded-full",
                    formState.type === "income"
                      ? "bg-[rgba(34,197,94,0.12)]"
                      : "bg-[rgba(239,68,68,0.12)]",
                  )}
                >
                  <Text
                    className={cn(
                      "font-semibold text-sm",
                      formState.type === "income"
                        ? "text-[#16a34a]"
                        : "text-[#ef4444]",
                    )}
                  >
                    {formState.type === "income" ? "Income" : "Expense"}
                  </Text>
                </View>
                <Text className="text-xs text-muted-foreground">
                  Type is fixed while editing
                </Text>
              </View>
            ) : (
              <TypeSelector value={formState.type} onChange={handleTypeChange} />
            )}
            <AmountHeroSection
              ref={amountHeroRef}
              value={formState.amount}
              type={formState.type}
              onChange={setAmount}
              onSubmitEditing={() => descriptionInputRef.current?.focus()}
              error={amountErrorVisible ? errors.amount : undefined}
              currencyFormatter={currencyFormatter}
            />
            {formState.type !== "transfer" && (
              <View>
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-sm text-muted-foreground">Category</Text>
                  <Pressable onPress={() => router.push('/setting/categories')}>
                    <Text className="text-xs text-primary">Manage</Text>
                  </Pressable>
                </View>
                <CategorySelector
                  categories={categories}
                  recent={recentCategories}
                  value={formState.categoryId}
                  onChange={setCategory}
                  type={formState.type === "income" ? "income" : "expense"}
                  error={errors.categoryId}
                  showErrors={categoryErrorVisible}
                />
              </View>
            )}
            {formState.type === "transfer" ? (
              <TransferAccountSelectors
                accounts={accounts}
                fromId={formState.fromAccountId}
                toId={formState.toAccountId}
                onChangeFrom={setFromAccount}
                onChangeTo={setToAccount}
                onSwap={handleSwapAccounts}
                errors={{
                  from: errors.fromAccountId,
                  to: errors.toAccountId,
                  same: errors.sameAccount,
                }}
                showErrors={accountErrorVisible}
              />
            ) : (
              <View>
                <Text className="text-sm text-muted-foreground mb-2">
                  Account
                </Text>
                <AccountPills
                  accounts={accounts}
                  selectedId={formState.accountId}
                  onSelect={setAccount}
                  error={undefined}
                  showErrors={false}
                />
                {accountErrorVisible && errors.accountId ? (
                  <Text className="text-destructive text-xs mt-2">
                    {errors.accountId}
                  </Text>
                ) : null}
              </View>
            )}
            <DateRow
              date={formState.date}
              time={formState.time}
              onDateChange={setDate}
              onTimeChange={setTime}
            />
            <DescriptionRow
              value={formState.description}
              onChange={setDescription}
              inputRef={descriptionInputRef}
              suggestedCategory={suggestedCategory}
              onAcceptSuggestion={() => {
                if (suggestedCategory) setCategory(suggestedCategory.id);
              }}
            />
            <AttachmentsSection
              attachments={formState.attachments}
              onPickImage={pickImage}
              onTakePhoto={takePhoto}
              onRemove={(uri) => removeAttachment(uri)}
              onPreview={setPreviewUri}
            />
          </ScrollView>
          {/* Footer placed after ScrollView so it doesn't overlap content. */}
          <View
            // use NativeWind tokens for background and border; styles.saveBar provides spacing
            className="bg-card border-t border-muted-foreground/10"
            style={[styles.saveBar, { paddingBottom: insets.bottom }]}
          >
            {isEditing ? (
              <Pressable
                onPress={handleDelete}
                className="py-2 items-center"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Delete transaction"
              >
                <Text className="text-destructive font-semibold text-sm">
                  Delete Transaction
                </Text>
              </Pressable>
            ) : null}
            <Button
              onPress={handleSave}
              disabled={!isValid || isSaving}
              className="w-full h-12"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Save transaction"
              style={{ opacity: !isValid || isSaving ? 0.5 : 1 }}
            >
              {isSaving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-primary-foreground font-semibold text-base">
                  {ctaLabel}
                </Text>
              )}
            </Button>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        visible={!!previewUri}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <Pressable
          style={styles.previewBackdrop}
          onPress={() => setPreviewUri(null)}
        >
          {previewUri ? (
            <Image
              source={{ uri: previewUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : null}
          <Pressable
            onPress={() => setPreviewUri(null)}
            className="mt-6 px-4 py-2 rounded-full bg-white/90"
          >
            <Text className="text-foreground font-semibold">Close</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
  typeSelector: {
    flexDirection: "row",
    borderRadius: 999,
    padding: 6,
  },
  typeSelectorButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  typeSelectorButtonActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  typeSelectorText: {
    fontWeight: "600",
    fontSize: 14,
  },
  typeSelectorTextActive: {
    color: "#1f2937", // foreground color (gray-800)
  },
  typeSelectorTextInactive: {
    color: "#9ca3af", // muted-foreground color (gray-400)
  },
  hiddenInput: {
    opacity: 0,
    position: "absolute",
  },
  amountText: {
    fontSize: 54,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  horizontalGap: {
    columnGap: 12,
  },
  saveBar: {
    // No absolute positioning so footer participates in layout
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
    // keep background transparent here; actual background uses NativeWind tokens
    backgroundColor: "transparent",
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  previewImage: {
    width: "100%",
    height: "70%",
    borderRadius: 24,
  },
});
