/**
 * Create Transaction Screen
 *
 * Full-screen form for creating or editing a transaction (expense, income,
 * transfer). Layout after Money Manager: type switch, a large amount, date and
 * time, then one grouped card of rows (category, account, note, receipt).
 * Category and account open bottom sheets (see
 * features/personal/components/transaction-form).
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
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { format, isToday, isYesterday } from "date-fns";
import {
  ArrowDownUp,
  ArrowLeft,
  Calendar,
  Clock,
  FileText,
  Tag,
  Trash2,
  Wallet,
} from "lucide-react-native";

import { cn } from "@/shared/utils/cn";
import { Icon } from "@/components/ui/icon";
import { contentColumnStyle } from "@/components/layout/ContentColumn";
import { useTheme } from "@/providers/ThemeProvider";
import { getColors } from "@/shared/theme";
import { useTransactionForm } from "@/features/personal/hooks/useTransactionForm";
import { usePersonalStore } from "@/features/personal/stores/personalStore";
import { useCurrency } from "@/features/settings";
import type { CategoryWithIcon } from "@/features/personal/stores/personalStore";
import type { TransactionFormType } from "@/features/personal/types/transactionForm";
import {
  AccountSheet,
  AttachmentRow,
  CategorySheet,
  FormRow,
} from "@/features/personal/components/transaction-form";

// ==========================================
// Constants & Helpers
// ==========================================

const STORAGE_KEYS = {
  lastType: "munsi:last-transaction-type",
  lastCategory: "munsi:last-transaction-category",
};

const MAX_ATTACHMENTS = 5;

type AccountSheetMode = "account" | "from" | "to";

interface AmountHeroHandle {
  focus: () => void;
  shake: () => void;
}

interface AmountHeroSectionProps {
  value: string;
  color: string;
  onChange: (value: string) => void;
  onSubmitEditing: () => void;
  error?: string;
  currencyFormatter: Intl.NumberFormat;
}

/**
 * Large mono amount. A hidden input owns the keyboard; tapping the number
 * focuses it. Shakes on an invalid submit.
 */
const AmountHeroSection = React.forwardRef<
  AmountHeroHandle,
  AmountHeroSectionProps
>(({ value, color, onChange, onSubmitEditing, error, currencyFormatter }, ref) => {
  const inputRef = useRef<TextInput>(null);
  const translateX = useSharedValue(0);

  React.useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    shake: () => {
      translateX.value = withSequence(
        withTiming(-8, { duration: 45 }),
        withTiming(8, { duration: 90 }),
        withTiming(0, { duration: 45 }),
      );
    },
  }));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const formattedValue = useMemo(() => {
    const parsed = Number(value || 0);
    return currencyFormatter.format(Number.isFinite(parsed) ? parsed : 0);
  }, [currencyFormatter, value]);

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      accessibilityRole="button"
      accessibilityLabel="Transaction amount"
      accessibilityValue={{ text: formattedValue }}
      className="items-center py-6"
    >
      <Animated.Text
        style={[
          {
            color: value ? color : `${color}66`,
            fontFamily: "JetBrainsMono-Medium",
            fontSize: 44,
            fontVariant: ["tabular-nums"],
          },
          animatedStyle,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formattedValue}
      </Animated.Text>
      <Text
        className={cn(
          "text-[12px] mt-1",
          error ? "text-expense" : "text-muted-foreground",
        )}
      >
        {error ?? (value ? "Tap to edit" : "Tap to enter amount")}
      </Text>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        returnKeyType="next"
        onSubmitEditing={onSubmitEditing}
        style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
});

AmountHeroSection.displayName = "AmountHeroSection";

interface TypeSelectorProps {
  value: TransactionFormType;
  onChange: (type: TransactionFormType) => void;
}

const TYPE_OPTIONS = [
  { key: "expense", label: "Expense" },
  { key: "income", label: "Income" },
  { key: "transfer", label: "Transfer" },
] as const;

/** Segmented switch: neutral track, the active segment lifts to the card. */
function TypeSelector({ value, onChange }: TypeSelectorProps) {
  return (
    <View className="flex-row bg-secondary rounded-full p-1">
      {TYPE_OPTIONS.map((option) => {
        const selected = value === option.key;
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              if (selected) return;
              Haptics.selectionAsync().catch(() => undefined);
              onChange(option.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            className={cn(
              "flex-1 h-9 rounded-full items-center justify-center",
              selected && "bg-card border border-border",
            )}
          >
            <Text
              className={cn(
                "text-[14px] font-semibold",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface DateTimeRowProps {
  date: Date;
  time: Date;
  isDark: boolean;
  onDateChange: (date: Date) => void;
  onTimeChange: (time: Date) => void;
}

/**
 * Date and time as two halves of one card. The form stores them separately
 * (combined on submit), so each opens its own native picker.
 */
function DateTimeRow({ date, time, isDark, onDateChange, onTimeChange }: DateTimeRowProps) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const dateLabel = useMemo(() => {
    if (isToday(date)) return "Today";
    if (isYesterday(date)) return "Yesterday";
    return format(date, "EEE, d MMM yyyy");
  }, [date]);

  const timeLabel = useMemo(() => format(time, "hh:mm a"), [time]);

  // Open the date spinner on the day already picked, at the picked time.
  const datePickerValue = useMemo(() => {
    const withTime = new Date(date);
    withTime.setHours(time.getHours(), time.getMinutes(), 0, 0);
    return withTime;
  }, [date, time]);

  return (
    <>
      <View className="flex-row bg-card rounded-2xl border border-border">
        <Pressable
          onPress={() => setShowDatePicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Date, ${dateLabel}`}
          className="flex-1 flex-row items-center gap-2.5 px-4 h-12"
        >
          <Icon as={Calendar} size={16} className="text-muted-foreground" />
          <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
            {dateLabel}
          </Text>
        </Pressable>
        <View className="w-px my-3 bg-border" />
        <Pressable
          onPress={() => setShowTimePicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Time, ${timeLabel}`}
          className="flex-row items-center gap-2.5 px-4 h-12"
        >
          <Icon as={Clock} size={16} className="text-muted-foreground" />
          <Text className="font-mono text-[14px] tabular-nums text-foreground">
            {timeLabel}
          </Text>
        </Pressable>
      </View>

      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="date"
        date={datePickerValue}
        isDarkModeEnabled={isDark}
        display={Platform.OS === "ios" ? "inline" : "default"}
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
        is24Hour={false}
        isDarkModeEnabled={isDark}
        display={Platform.OS === "ios" ? "spinner" : "default"}
        onConfirm={(selected) => {
          setShowTimePicker(false);
          onTimeChange(selected);
        }}
        onCancel={() => setShowTimePicker(false)}
      />
    </>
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
      accountId: existing.accountId || null,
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
      if (!tx.accountId) return;
      counts[tx.accountId] = (counts[tx.accountId] || 0) + 1;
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
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [accountSheet, setAccountSheet] = useState<AccountSheetMode | null>(null);

  const colors = getColors(isDark);
  const { format: formatMoney } = useCurrency();
  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  // Category row shows "Parent › Child" (the form stores the leaf id).
  const selectedCategory = formState.categoryId
    ? categoryMap.get(formState.categoryId)
    : undefined;
  const parentCategory = selectedCategory?.parentId
    ? categoryMap.get(selectedCategory.parentId)
    : undefined;
  const categoryLabel = selectedCategory
    ? parentCategory
      ? `${parentCategory.name} › ${selectedCategory.name}`
      : selectedCategory.name
    : undefined;

  const amountColor =
    formState.type === "income"
      ? colors.success
      : formState.type === "transfer"
        ? colors.primary
        : colors.foreground;

  const accountRow = (mode: AccountSheetMode, label: string, id: string | null, first?: boolean) => {
    const account = id ? accountById.get(id) : undefined;
    return (
      <FormRow
        first={first}
        icon={Wallet}
        label={label}
        value={account?.name}
        placeholder="Choose account"
        meta={account ? formatMoney(account.balance) : undefined}
        onPress={() => setAccountSheet(mode)}
      />
    );
  };

  const sheetAccountValue =
    accountSheet === "from"
      ? formState.fromAccountId
      : accountSheet === "to"
        ? formState.toAccountId
        : formState.accountId;

  const canSave = isValid && !isSaving;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
        {/* Header */}
        <View className="flex-row items-center h-14 px-2">
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="w-10 h-10 rounded-full items-center justify-center active:bg-secondary"
          >
            <Icon as={ArrowLeft} size={20} className="text-foreground" />
          </Pressable>
          <Text className="flex-1 text-[17px] font-semibold text-foreground ml-1">
            {headerTitle}
          </Text>
          {isEditing ? (
            <Pressable
              onPress={handleDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete transaction"
              className="w-10 h-10 rounded-full items-center justify-center active:bg-secondary"
            >
              <Icon as={Trash2} size={18} className="text-expense" />
            </Pressable>
          ) : null}
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            style={contentColumnStyle}
            contentContainerClassName="px-4 pb-6 gap-4"
            keyboardShouldPersistTaps="handled"
          >
            {isEditing ? (
              <Text className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground text-center pt-1">
                Editing {formState.type === "income" ? "income" : "expense"} · type is fixed
              </Text>
            ) : (
              <TypeSelector value={formState.type} onChange={handleTypeChange} />
            )}

            <AmountHeroSection
              ref={amountHeroRef}
              value={formState.amount}
              color={amountColor}
              onChange={setAmount}
              onSubmitEditing={() => descriptionInputRef.current?.focus()}
              error={amountErrorVisible ? errors.amount : undefined}
              currencyFormatter={currencyFormatter}
            />

            <DateTimeRow
              date={formState.date}
              time={formState.time}
              isDark={isDark}
              onDateChange={setDate}
              onTimeChange={setTime}
            />

            {/* Details: one grouped card */}
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {formState.type === "transfer" ? (
                <>
                  {accountRow("from", "From", formState.fromAccountId, true)}
                  {accountRow("to", "To", formState.toAccountId)}
                </>
              ) : (
                <>
                  <FormRow
                    first
                    icon={selectedCategory?.icon ?? Tag}
                    tint={selectedCategory?.color}
                    label="Category"
                    value={categoryLabel}
                    placeholder="Choose category"
                    onPress={() => setCategorySheetOpen(true)}
                  />
                  {accountRow("account", "Account", formState.accountId)}
                </>
              )}
              <FormRow icon={FileText} label="Note">
                <TextInput
                  ref={descriptionInputRef}
                  value={formState.description}
                  onChangeText={setDescription}
                  placeholder={formState.type === "income" ? "Where's it from?" : "What was it for?"}
                  placeholderClassName="text-muted-foreground"
                  className="text-[15px] text-foreground p-0 mt-0.5"
                  returnKeyType="done"
                />
              </FormRow>
              <AttachmentRow
                attachments={formState.attachments}
                max={MAX_ATTACHMENTS}
                onPickImage={pickImage}
                onTakePhoto={takePhoto}
                onRemove={(uri) => removeAttachment(uri)}
                onPreview={setPreviewUri}
              />
            </View>

            {formState.type === "transfer" ? (
              <Pressable
                onPress={handleSwapAccounts}
                accessibilityRole="button"
                accessibilityLabel="Swap accounts"
                className="self-center flex-row items-center gap-1.5 h-8 px-3 rounded-full bg-secondary"
              >
                <Icon as={ArrowDownUp} size={14} className="text-secondary-foreground" />
                <Text className="text-[13px] font-medium text-secondary-foreground">Swap</Text>
              </Pressable>
            ) : null}

            {categoryErrorVisible && errors.categoryId ? (
              <Text className="text-[12px] text-expense px-1">{errors.categoryId}</Text>
            ) : null}
            {accountErrorVisible ? (
              <Text className="text-[12px] text-expense px-1">
                {errors.sameAccount ?? errors.accountId ?? errors.fromAccountId ?? errors.toAccountId}
              </Text>
            ) : null}

            {suggestedCategory && suggestedCategory.id !== formState.categoryId ? (
              <Pressable
                onPress={() => setCategory(suggestedCategory.id)}
                className="self-start flex-row items-center gap-1.5 h-8 px-3 rounded-full bg-secondary"
              >
                <Text className="text-[13px] text-muted-foreground">Use</Text>
                <Text className="text-[13px] font-medium text-foreground">
                  {suggestedCategory.name}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>

          {/* Footer */}
          <View
            className="px-4 pt-3 border-t border-border bg-background"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <Pressable
              onPress={handleSave}
              disabled={!canSave}
              accessibilityRole="button"
              accessibilityLabel="Save transaction"
              accessibilityState={{ disabled: !canSave }}
              className={cn(
                "h-12 rounded-full bg-primary items-center justify-center",
                !canSave && "opacity-40",
              )}
            >
              {isSaving ? (
                <ActivityIndicator color={colors["primary-foreground"]} />
              ) : (
                <Text className="text-[15px] font-semibold text-primary-foreground">
                  {ctaLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <CategorySheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        onManage={() => {
          setCategorySheetOpen(false);
          router.push("/setting/categories");
        }}
        categories={categories}
        recent={recentCategories}
        type={formState.type === "income" ? "income" : "expense"}
        value={formState.categoryId}
        onChange={setCategory}
      />

      <AccountSheet
        visible={accountSheet !== null}
        title={accountSheet === "from" ? "From account" : accountSheet === "to" ? "To account" : "Account"}
        onClose={() => setAccountSheet(null)}
        accounts={accounts}
        value={sheetAccountValue}
        disabledId={
          accountSheet === "from"
            ? formState.toAccountId
            : accountSheet === "to"
              ? formState.fromAccountId
              : null
        }
        formatAmount={formatMoney}
        onChange={(id) => {
          if (accountSheet === "from") setFromAccount(id);
          else if (accountSheet === "to") setToAccount(id);
          else setAccount(id);
        }}
      />

      <Modal
        visible={!!previewUri}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <Pressable
          className="flex-1 bg-black/85 items-center justify-center p-6"
          onPress={() => setPreviewUri(null)}
        >
          {previewUri ? (
            <Image
              source={{ uri: previewUri }}
              className="w-full h-[70%] rounded-3xl"
              resizeMode="contain"
            />
          ) : null}
          <View className="mt-6 h-10 px-5 rounded-full bg-card items-center justify-center">
            <Text className="text-[14px] font-semibold text-foreground">Close</Text>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
