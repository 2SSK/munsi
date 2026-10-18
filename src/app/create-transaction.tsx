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
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { getDateLocale, getLanguageInfo } from "@/i18n";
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
import { computeAccountBalance } from "@/features/personal/utils";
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

/**
 * useTransactionForm reports validation errors as English strings; map the
 * known ones to locale keys (unknown messages pass through unchanged).
 */
const FORM_ERROR_KEYS = {
  "Amount is required": "transactionForm.errors.amountRequired",
  "Amount must be greater than 0": "transactionForm.errors.amountPositive",
  "Category is required": "transactionForm.errors.categoryRequired",
  "Source account is required": "transactionForm.errors.fromRequired",
  "Destination account is required": "transactionForm.errors.toRequired",
  "Source and destination accounts must be different": "transactionForm.errors.sameAccount",
  "Account is required": "transactionForm.errors.accountRequired",
} as const;

function translateFormError(t: TFunction, message: string | undefined): string | undefined {
  if (!message) return message;
  const key = FORM_ERROR_KEYS[message as keyof typeof FORM_ERROR_KEYS];
  return key ? t(key) : message;
}

type AccountSheetMode = "account" | "from" | "to";

/** Comparable fingerprint of the editable fields (edit-mode dirty check). */
function formSnapshot(form: {
  type: string;
  amount: string;
  date: Date;
  time: Date;
  categoryId: string | null;
  description: string;
  accountId: string | null;
  attachments: string[];
}): string {
  return JSON.stringify([
    form.type,
    Number(form.amount || 0),
    format(form.date, "yyyy-MM-dd"),
    format(form.time, "HH:mm"),
    form.categoryId,
    form.description.trim(),
    form.accountId,
    form.attachments.length,
  ]);
}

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
  const { t } = useTranslation();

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
      accessibilityLabel={t("transactionForm.amountA11y")}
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
        {error ?? (value ? t("transactionForm.tapToEdit") : t("transactionForm.tapToEnter"))}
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

/** Accent per transaction type: expense red, income green, transfer neutral. */
const TYPE_TEXT: Record<TransactionFormType, string> = {
  expense: "text-expense",
  income: "text-success",
  transfer: "text-primary",
};
/**
 * Save-button colour pair per type, as theme-token keys. Applied via style
 * from getColors(isDark) — not className — so fill and label always come
 * from the same palette (NativeWind's scheme can disagree with the app
 * theme; see ROADMAP "Theme: two sources of truth").
 */
const TYPE_BUTTON = {
  expense: { bg: "expense", text: "expense-foreground" },
  income: { bg: "success", text: "success-foreground" },
  transfer: { bg: "primary", text: "primary-foreground" },
} as const;

/** Labels are `transactionTypes.<key>`. */
const TYPE_OPTIONS = [
  { key: "expense" },
  { key: "income" },
  { key: "transfer" },
] as const;

/** Segmented switch: neutral track, the active segment lifts to the card. */
function TypeSelector({ value, onChange }: TypeSelectorProps) {
  const { t } = useTranslation();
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
                !selected && "text-muted-foreground",
                selected && TYPE_TEXT[option.key],
              )}
            >
              {t(`transactionTypes.${option.key}`)}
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
  const { t, i18n } = useTranslation();

  // Worded dates follow the UI language (i18n.language keys the memo).
  const dateLabel = useMemo(() => {
    if (isToday(date)) return t("common.today");
    if (isYesterday(date)) return t("common.yesterday");
    return format(date, "EEE, d MMM yyyy", { locale: getDateLocale() });
  }, [date, t, i18n.language]);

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
          accessibilityLabel={t("transactionForm.dateA11y", { date: dateLabel })}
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
          accessibilityLabel={t("transactionForm.timeA11y", { time: timeLabel })}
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
        locale={getLanguageInfo().intlLocale}
        confirmTextIOS={t("common.confirm")}
        cancelTextIOS={t("common.cancel")}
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
        locale={getLanguageInfo().intlLocale}
        confirmTextIOS={t("common.confirm")}
        cancelTextIOS={t("common.cancel")}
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

  const { currency, format: formatMoney } = useCurrency();
  const { t } = useTranslation();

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
  // What the form held when the edit opened; null for a new transaction.
  const initialSnapshot = useRef<string | null>(null);
  useEffect(() => {
    if (!isEditing || !transactionId || hasInitializedEdit.current) return;

    const existing = usePersonalStore
      .getState()
      .transactions.find((t) => t.id === transactionId);
    if (!existing) {
      Alert.alert(
        t("transactionForm.notFoundTitle"),
        t("transactionForm.notFoundBody"),
        [{ text: t("common.ok"), onPress: () => router.back() }],
      );
      return;
    }

    hasInitializedEdit.current = true;

    // A transfer is two linked legs; editing one leg would unbalance them.
    if (existing.type === "transfer") {
      const legs = usePersonalStore
        .getState()
        .transactions.filter((t) => t.transferId && t.transferId === existing.transferId);
      Alert.alert(
        t("transactionForm.transferTitle"),
        t("transactionForm.transferNotEditable"),
        [
          { text: t("common.close"), style: "cancel", onPress: () => router.back() },
          {
            text: t("transactionForm.deleteTransfer"),
            style: "destructive",
            onPress: () => {
              router.back();
              Promise.all(legs.map((leg) => deleteTransaction(leg.id))).catch((error) =>
                Alert.alert(t("transactionForm.notDeleted"), error instanceof Error ? error.message : String(error)),
              );
            },
          },
        ],
      );
      return;
    }

    const date = new Date(existing.date);
    const initial = {
      type: existing.type,
      amount: String(existing.amount),
      date,
      time: date,
      categoryId: existing.category ?? null,
      description: existing.description ?? "",
      accountId: existing.accountId || null,
    };
    initialSnapshot.current = formSnapshot({ ...initial, attachments: [] });
    initializeForm(initial);
  }, [deleteTransaction, initializeForm, isEditing, router, t, transactionId]);

  // Restore the last-used type for NEW entries only: in edit mode it would
  // overwrite the loaded transaction's type (and make the form look edited).
  useEffect(() => {
    if (isEditing) return;
    AsyncStorage.getItem(STORAGE_KEYS.lastType)
      .then((stored) => {
        if (!stored) return;
        if (["expense", "income", "transfer"].includes(stored)) {
          setType(stored as TransactionFormType);
        }
      })
      .catch(() => undefined);
  }, [isEditing, setType]);

  useEffect(() => {
    if (isEditing) return;
    AsyncStorage.setItem(STORAGE_KEYS.lastType, formState.type).catch(
      () => undefined,
    );
  }, [formState.type, isEditing]);

  // Defaults only ever pick an active account (deactivated ones stay in the
  // store for history and Settings, but shouldn't receive new entries).
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive !== false),
    [accounts],
  );

  const mostUsedAccountId = useMemo(() => {
    const activeIds = new Set(activeAccounts.map((a) => a.id));
    const counts: Record<string, number> = {};
    transactions.forEach((tx) => {
      if (!tx.accountId || !activeIds.has(tx.accountId)) return;
      counts[tx.accountId] = (counts[tx.accountId] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] ?? activeAccounts[0]?.id ?? null;
  }, [activeAccounts, transactions]);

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
    if (!activeAccounts.length) return;
    if (formState.type === "transfer") {
      if (!formState.fromAccountId) {
        setFromAccount(mostUsedAccountId ?? activeAccounts[0].id);
      }
      if (!formState.toAccountId) {
        const alternative =
          activeAccounts.find((acc) => acc.id !== formState.fromAccountId)?.id ??
          activeAccounts[0].id;
        setToAccount(alternative);
      }
    } else if (!formState.accountId) {
      setAccount(mostUsedAccountId ?? activeAccounts[0].id);
    }
  }, [
    activeAccounts,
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

    const commit = async () => {
      setIsSaving(true);
      // handleSubmit hands the write to the store optimistically and returns
      // without waiting for the database, so the screen closes immediately.
      const success = await handleSubmit();
      setIsSaving(false);
      if (success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined,
        );
        router.back();
      }
    };

    // Money leaving a non-credit account: confirm before it goes below zero.
    const sourceId =
      formState.type === "transfer"
        ? formState.fromAccountId
        : formState.type === "expense"
          ? formState.accountId
          : null;
    const source = sourceId ? accounts.find((a) => a.id === sourceId) : undefined;
    if (source && source.type !== "credit") {
      const existing = isEditing
        ? transactions.find((t) => t.id === transactionId)
        : undefined;
      // Editing an expense on the same account: its old amount is already in
      // the balance, so add it back before applying the new one.
      const refund =
        existing && existing.type === "expense" && existing.accountId === source.id
          ? existing.amount
          : 0;
      const after =
        computeAccountBalance(source, transactions) + refund - Number(formState.amount);
      if (after < 0) {
        Alert.alert(
          t("transactionForm.goesNegativeTitle", { account: source.name }),
          t("transactionForm.goesNegativeBody", { account: source.name, amount: formatMoney(after) }),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("common.save"), onPress: () => void commit() },
          ],
        );
        return;
      }
    }

    await commit();
  }, [
    accounts,
    errors.amount,
    formState.accountId,
    formState.amount,
    formState.fromAccountId,
    formState.type,
    formatMoney,
    handleSubmit,
    isEditing,
    isSaving,
    isValid,
    router,
    t,
    transactionId,
    transactions,
  ]);

  const headerTitle = useMemo(() => {
    if (isEditing) {
      switch (formState.type) {
        case "income":
          return t("transactionForm.titleEditIncome");
        case "transfer":
          return t("transactionForm.titleEditTransfer");
        default:
          return t("transactionForm.titleEditExpense");
      }
    }
    switch (formState.type) {
      case "expense":
        return t("transactionForm.titleAddExpense");
      case "income":
        return t("transactionForm.titleAddIncome");
      case "transfer":
        return t("transactionForm.titleTransfer");
      default:
        return t("transactionForm.titleNew");
    }
  }, [formState.type, isEditing, t]);

  const ctaLabel = useMemo(() => {
    if (isEditing) return t("transactionForm.saveChanges");
    switch (formState.type) {
      case "expense":
        return t("transactionForm.titleAddExpense");
      case "income":
        return t("transactionForm.titleAddIncome");
      case "transfer":
        return t("transactionForm.titleTransfer");
      default:
        return t("transactionForm.saveTransaction");
    }
  }, [formState.type, isEditing, t]);

  // Edit: dirty only when something differs from what was loaded.
  // New: dirty once the user has entered anything.
  const isDirty = initialSnapshot.current !== null
    ? formSnapshot(formState) !== initialSnapshot.current
    : !!(formState.amount || formState.description || formState.attachments.length);

  const handleClose = useCallback(() => {
    if (!isDirty) {
      router.back();
      return;
    }
    Alert.alert(
      isEditing ? t("transactionForm.saveChangesPrompt") : t("transactionForm.discardEntryPrompt"),
      isEditing ? t("transactionForm.editedBody") : t("transactionForm.unsavedBody"),
      isEditing
        ? [
            { text: t("common.keepEditing"), style: "cancel" },
            { text: t("common.discard"), style: "destructive", onPress: () => router.back() },
            { text: t("common.save"), onPress: () => void handleSave() },
          ]
        : [
            { text: t("common.keepEditing"), style: "cancel" },
            { text: t("common.discard"), style: "destructive", onPress: () => router.back() },
          ],
    );
  }, [handleSave, isDirty, isEditing, router, t]);

  const handleDelete = useCallback(() => {
    if (!transactionId) return;
    Alert.alert(t("transactionForm.deleteTitle"), t("transactionForm.deleteBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => {
          // Optimistic: the store drops the row now; restore + alert on failure.
          router.back();
          deleteTransaction(transactionId)
            .catch((error) => {
              console.error("[CreateTransaction] Delete failed:", error);
              Alert.alert(
                t("common.error"),
                error instanceof Error
                  ? error.message
                  : t("transactionForm.deleteFailed"),
              );
            });
        },
      },
    ]);
  }, [deleteTransaction, router, t, transactionId]);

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
  // The sheet shows live balances (opening balance ± transactions), not the
  // stored opening balance.
  // Inactive accounts are not offered — except one this form already uses
  // (e.g. editing an old transaction), so the current choice stays visible.
  const accountsWithBalance = useMemo(
    () =>
      accounts
        .filter(
          (a) =>
            a.isActive !== false ||
            a.id === formState.accountId ||
            a.id === formState.fromAccountId ||
            a.id === formState.toAccountId,
        )
        .map((a) => ({ ...a, balance: computeAccountBalance(a, transactions) })),
    [accounts, transactions, formState.accountId, formState.fromAccountId, formState.toAccountId],
  );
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

  // Red/green accent per type (transfer: neutral primary).
  const amountColor =
    formState.type === "income"
      ? colors.success
      : formState.type === "transfer"
        ? colors.primary
        : colors.expense;

  const accountRow = (mode: AccountSheetMode, label: string, id: string | null, first?: boolean) => {
    const account = id ? accountById.get(id) : undefined;
    return (
      <FormRow
        first={first}
        icon={Wallet}
        label={label}
        value={account?.name}
        placeholder={t("transactionForm.chooseAccount")}
        meta={account ? formatMoney(computeAccountBalance(account, transactions)) : undefined}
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
            accessibilityLabel={t("common.back")}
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
              accessibilityLabel={t("transactionForm.deleteA11y")}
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
                {formState.type === "income" ? t("transactionForm.editingIncome") : t("transactionForm.editingExpense")}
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
              error={amountErrorVisible ? translateFormError(t, errors.amount) : undefined}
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
                  {accountRow("from", t("transactionForm.from"), formState.fromAccountId, true)}
                  {accountRow("to", t("transactionForm.to"), formState.toAccountId)}
                </>
              ) : (
                <>
                  <FormRow
                    first
                    icon={selectedCategory?.icon ?? Tag}
                    tint={selectedCategory?.color}
                    label={t("transactionForm.category")}
                    value={categoryLabel}
                    placeholder={t("transactionForm.chooseCategory")}
                    onPress={() => setCategorySheetOpen(true)}
                  />
                  {accountRow("account", t("transactionForm.account"), formState.accountId)}
                </>
              )}
              <FormRow icon={FileText} label={t("transactionForm.note")}>
                <TextInput
                  ref={descriptionInputRef}
                  value={formState.description}
                  onChangeText={setDescription}
                  placeholder={formState.type === "income" ? t("transactionForm.notePlaceholderIncome") : t("transactionForm.notePlaceholderExpense")}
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
                accessibilityLabel={t("transactionForm.swapA11y")}
                className="self-center flex-row items-center gap-1.5 h-8 px-3 rounded-full bg-secondary"
              >
                <Icon as={ArrowDownUp} size={14} className="text-secondary-foreground" />
                <Text className="text-[13px] font-medium text-secondary-foreground">{t("transactionForm.swap")}</Text>
              </Pressable>
            ) : null}

            {categoryErrorVisible && errors.categoryId ? (
              <Text className="text-[12px] text-expense px-1">{translateFormError(t, errors.categoryId)}</Text>
            ) : null}
            {accountErrorVisible ? (
              <Text className="text-[12px] text-expense px-1">
                {translateFormError(t, errors.sameAccount ?? errors.accountId ?? errors.fromAccountId ?? errors.toAccountId)}
              </Text>
            ) : null}

            {suggestedCategory && suggestedCategory.id !== formState.categoryId ? (
              <Pressable
                onPress={() => setCategory(suggestedCategory.id)}
                className="self-start flex-row items-center gap-1.5 h-8 px-3 rounded-full bg-secondary"
              >
                <Text className="text-[13px] text-muted-foreground">{t("transactionForm.use")}</Text>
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
              accessibilityLabel={t("transactionForm.saveA11y")}
              accessibilityState={{ disabled: !canSave }}
              className={cn(
                "h-12 rounded-full items-center justify-center",
                !canSave && "opacity-40",
              )}
              style={{ backgroundColor: colors[TYPE_BUTTON[formState.type].bg] }}
            >
              {isSaving ? (
                <ActivityIndicator color={colors[TYPE_BUTTON[formState.type].text]} />
              ) : (
                <Text
                  className="text-[15px] font-semibold"
                  style={{ color: colors[TYPE_BUTTON[formState.type].text] }}
                >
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
        title={accountSheet === "from" ? t("transactionForm.fromAccount") : accountSheet === "to" ? t("transactionForm.toAccount") : t("transactionForm.account")}
        onClose={() => setAccountSheet(null)}
        accounts={accountsWithBalance}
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
            <Text className="text-[14px] font-semibold text-foreground">{t("common.close")}</Text>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
