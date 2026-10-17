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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Tag,
  X,
} from "lucide-react-native";

import { cn } from "@/shared/utils/cn";
import { formatCurrency } from "@/shared/utils";
import { buildCategoryTree, resolveCategorySelection } from "@/features/personal/utils";
import type { CategoryTreeNode } from "@/features/personal/utils";
import { SettingsHeader } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { contentColumnStyle } from "@/components/layout/ContentColumn";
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
      <View className="rounded-2xl bg-card/95 dark:bg-gray-900/80 px-6 py-5 items-center">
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

interface CategoryFieldsProps {
  categories: CategoryWithIcon[];
  recent: CategoryWithIcon[];
  value: string | null;
  onChange: (id: string | null) => void;
  type: "expense" | "income";
  error?: string;
  showErrors: boolean;
}

type CategorySheetMode = "category" | "subcategory";

/**
 * Bottom sheet that lists a set of options.
 *
 * Rendered in place of the keyboard: the panel is anchored to the bottom edge
 * and capped at roughly one keyboard's height. Tapping anywhere on the dimmed
 * backdrop closes it.
 */
function PickerSheet({
  visible,
  title,
  subtitle,
  onClose,
  onBack,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityLabel="Close"
        accessibilityRole="button"
      >
        {/* Swallow taps on the panel so they don't reach the backdrop. */}
        <View
          onStartShouldSetResponder={() => true}
          className="bg-card"
          style={[
            styles.sheetPanel,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View className="flex-row items-center justify-between mb-1">
            {onBack ? (
              <Pressable
                onPress={onBack}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Back to categories"
                className="p-1 -ml-1 rounded-full"
              >
                <Icon as={ChevronLeft} size={20} className="text-foreground" />
              </Pressable>
            ) : (
              <View className="w-6" />
            )}
            <Text className="text-base font-semibold text-foreground">
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="p-1 -mr-1 rounded-full md:p-2"
            >
              <Icon as={X} size={18} className="text-muted-foreground" />
            </Pressable>
          </View>
          {subtitle ? (
            <Text className="text-xs text-muted-foreground text-center mb-2">
              {subtitle}
            </Text>
          ) : null}
          <ScrollView
            style={styles.sheetScroll}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

function SheetOption({
  category,
  selected,
  showChevron,
  onPress,
}: {
  category: CategoryWithIcon;
  selected: boolean;
  showChevron: boolean;
  onPress: () => void;
}) {
  const IconComponent = category.icon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        "flex-row items-center gap-3 px-4 py-3 rounded-xl",
        selected ? "bg-primary/10" : "active:bg-secondary",
      )}
    >
      {IconComponent ? (
        <Icon
          as={IconComponent}
          size={18}
          className={selected ? "text-primary" : "text-muted-foreground"}
        />
      ) : null}
      <Text
        className={cn(
          "flex-1 text-base",
          selected
            ? "text-primary font-semibold"
            : "text-foreground",
        )}
      >
        {category.name}
      </Text>
      {selected ? (
        <Icon as={Check} size={18} className="text-primary" />
      ) : showChevron ? (
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      ) : null}
    </Pressable>
  );
}

/**
 * Category and Subcategory fields.
 *
 * Both start empty and open the picker sheet when tapped. Picking a parent with
 * children drills into them instead of closing the sheet; picking a leaf stores
 * it and closes. The form tracks a single `categoryId`, so selecting a
 * subcategory stores the child's id (the parent is recovered from `parentId`).
 */
function CategoryFields({
  categories,
  recent,
  value,
  onChange,
  type,
  error,
  showErrors,
}: CategoryFieldsProps) {
  const [sheet, setSheet] = useState<CategorySheetMode | null>(null);
  const [drillId, setDrillId] = useState<string | null>(null);

  // Reuse the shared tree builder so the picker orders options the same way as
  // the rest of the app. Icons are resolved separately because the store keeps
  // resolved components while the tree helper is string-typed.
  const rootNodes = useMemo(
    () =>
      buildCategoryTree(
        categories
          .filter((c) => c.type === type)
          .map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
            parentId: c.parentId ?? null,
          })),
      ),
    [categories, type],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, CategoryTreeNode>();
    // Plain function, not a hook: this runs inside useMemo's factory.
    const walk = (nodes: CategoryTreeNode[]) => {
      nodes.forEach((node) => {
        map.set(node.id, node);
        walk(node.children);
      });
    };
    walk(rootNodes);
    return map;
  }, [rootNodes]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const toEntity = useCallback(
    (node: CategoryTreeNode): CategoryWithIcon | null =>
      categoryById.get(node.id) ?? null,
    [categoryById],
  );

  // The form stores a single id, so derive what each field shows: picking a
  // subcategory must still surface its parent in the Category field.
  const selection = useMemo(
    () => resolveCategorySelection(rootNodes, value),
    [rootNodes, value],
  );

  const hasSubcategories = selection.hasSubcategories;

  const closeSheet = useCallback(() => {
    setSheet(null);
    setDrillId(null);
  }, []);

  const openSheet = useCallback((mode: CategorySheetMode) => {
    setDrillId(null);
    setSheet(mode);
  }, []);

  const handlePick = useCallback(
    (node: CategoryTreeNode) => {
      const entity = toEntity(node);
      if (!entity) return;
      Haptics.selectionAsync().catch(() => undefined);

      if (node.children.length > 0) {
        setDrillId(node.id);
        return;
      }
      onChange(node.id);
      closeSheet();
    },
    [closeSheet, onChange, toEntity],
  );

  const clearSubcategory = useCallback(() => {
    if (!selection.parentId) return;
    Haptics.selectionAsync().catch(() => undefined);
    onChange(selection.parentId);
    closeSheet();
  }, [closeSheet, onChange, selection.parentId]);

  // Which list the sheet is currently showing.
  const options = useMemo<CategoryWithIcon[]>(() => {
    if (sheet === "subcategory") {
      return (nodeById.get(selection.parentId ?? "")?.children ?? [])
        .map(toEntity)
        .filter((c): c is CategoryWithIcon => c !== null);
    }
    if (drillId) {
      return (nodeById.get(drillId)?.children ?? [])
        .map(toEntity)
        .filter((c): c is CategoryWithIcon => c !== null);
    }
    return rootNodes.map(toEntity).filter((c): c is CategoryWithIcon => c !== null);
  }, [drillId, nodeById, rootNodes, selection.parentId, sheet, toEntity]);

  const drilledParent = drillId ? categoryById.get(drillId) : undefined;
  const showRecents = sheet === "category" && !drillId && recent.length > 0;

  return (
    <View>
      <View className="mb-2">
        <Text className="text-sm text-muted-foreground mb-2">Category</Text>
        <Pressable
          onPress={() => openSheet("category")}
          accessibilityRole="button"
          accessibilityLabel="Select category"
          className="flex-row items-center gap-3 rounded-2xl bg-card/95 px-4 py-3"
        >
          <Icon
            as={
              (selection.parentId
                ? categoryById.get(selection.parentId)?.icon
                : undefined) ?? Tag
            }
            size={18}
            className="text-muted-foreground"
          />
          <Text
            className={cn(
              "flex-1 text-base",
              selection.parentName
                ? "text-foreground font-semibold"
                : "text-muted-foreground",
            )}
          >
            {selection.parentName ?? "Select category"}
          </Text>
          <Icon as={ChevronDown} size={18} className="text-muted-foreground" />
        </Pressable>
      </View>

      {hasSubcategories ? (
        <View className="mt-4">
          <Text className="text-sm text-muted-foreground mb-2">Subcategory</Text>
          <Pressable
            onPress={() => openSheet("subcategory")}
            accessibilityRole="button"
            accessibilityLabel="Select subcategory"
            className="flex-row items-center gap-3 rounded-2xl bg-card/95 px-4 py-3"
          >
            <Icon
              as={
                (selection.childId
                  ? categoryById.get(selection.childId)?.icon
                  : undefined) ?? Tag
              }
              size={18}
              className="text-muted-foreground"
            />
            <Text
              className={cn(
                "flex-1 text-base",
                selection.childName
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground",
              )}
            >
              {selection.childName ?? "Select subcategory"}
            </Text>
            <Icon as={ChevronDown} size={18} className="text-muted-foreground" />
          </Pressable>
        </View>
      ) : null}

      {showErrors && error ? (
        <Text className="text-destructive text-xs mt-2">{error}</Text>
      ) : null}

      <PickerSheet
        visible={sheet !== null}
        title={
          drilledParent?.name ??
          (sheet === "subcategory" ? "Select subcategory" : "Select category")
        }
        subtitle={
          sheet === "subcategory" && selection.parentName
            ? `Within ${selection.parentName}`
            : undefined
        }
        onClose={closeSheet}
        onBack={
          drillId
            ? () => setDrillId(null)
            : sheet === "subcategory" && selection.parentId
              ? () => setSheet("category")
              : undefined
        }
      >
        {showRecents ? (
          <View className="mb-2">
            <Text className="text-xs text-muted-foreground px-4 pb-1">
              Recent
            </Text>
            {recent
              .filter((c) => c.type === type)
              .map((c) => (
                <SheetOption
                  key={`recent-${c.id}`}
                  category={c}
                  selected={c.id === value}
                  showChevron={false}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    onChange(c.id);
                    closeSheet();
                  }}
                />
              ))}
          </View>
        ) : null}

        {options.length === 0 ? (
          <Text className="text-muted-foreground text-sm px-4 py-6 text-center">
            {sheet === "subcategory"
              ? "No subcategories here."
              : "No categories yet. Add some from Settings."}
          </Text>
        ) : (
          options.map((c) => (
            <SheetOption
              key={c.id}
              category={c}
              selected={c.id === value}
              showChevron={(nodeById.get(c.id)?.children.length ?? 0) > 0}
              onPress={() => {
                const node = nodeById.get(c.id);
                if (node) handlePick(node);
              }}
            />
          ))
        )}

        {sheet === "subcategory" && selection.childId ? (
          <Pressable
            onPress={clearSubcategory}
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-4 py-3 mt-1"
          >
            <Icon as={X} size={18} className="text-muted-foreground" />
            <Text className="text-base text-muted-foreground">Clear</Text>
          </Pressable>
        ) : null}
      </PickerSheet>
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

interface DateTimeRowProps {
  date: Date;
  time: Date;
  onDateChange: (date: Date) => void;
  onTimeChange: (time: Date) => void;
}

/**
 * Date and time as two separate fields.
 *
 * The form stores them independently (date = Y/M/D, time = H/M, combined on
 * submit), so each half can be picked on its own. Tapping outside the native
 * picker dismisses it: the iOS modal wires its backdrop to `onCancel` and the
 * Android dialog reports a `dismissed` event.
 */
function DateTimeRow({ date, time, onDateChange, onTimeChange }: DateTimeRowProps) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const dateLabel = useMemo(() => {
    if (isToday(date)) return "Today";
    if (isYesterday(date)) return "Yesterday";
    return format(date, "MMM d, yyyy");
  }, [date]);

  const timeLabel = useMemo(() => format(time, "hh:mm a"), [time]);

  // Keep the picker's initial value on the same day as the stored date so the
  // spinner opens on the day the user already picked.
  const datePickerValue = useMemo(() => {
    const withTime = new Date(date);
    withTime.setHours(time.getHours(), time.getMinutes(), 0, 0);
    return withTime;
  }, [date, time]);

  const fieldClass = "flex-1 flex-row items-center justify-between";

  return (
    <>
      <View className="flex-row items-center rounded-2xl bg-card/95 px-4 py-3 gap-3">
        <Icon as={Calendar} size={18} className="text-muted-foreground" />
        <Pressable
          onPress={() => setShowDatePicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Date, ${dateLabel}`}
          className={fieldClass}
        >
          <Text className="text-foreground font-semibold text-base">
            {dateLabel}
          </Text>
          <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
        </Pressable>
        <View className="w-px h-6 bg-muted-foreground/20" />
        <Pressable
          onPress={() => setShowTimePicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`Time, ${timeLabel}`}
          className={fieldClass}
        >
          <Text className="text-foreground font-semibold text-base">
            {timeLabel}
          </Text>
          <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
        </Pressable>
      </View>

      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="date"
        date={datePickerValue}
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
            style={contentColumnStyle}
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
            <DateTimeRow
              date={formState.date}
              time={formState.time}
              onDateChange={setDate}
              onTimeChange={setTime}
            />
            {formState.type !== "transfer" && (
              <View>
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-sm text-muted-foreground">Category</Text>
                  <Pressable onPress={() => router.push("/setting/categories")}>
                    <Text className="text-xs text-primary">Manage</Text>
                  </Pressable>
                </View>
                <CategoryFields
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
            <DescriptionRow
              value={formState.description}
              onChange={setDescription}
              inputRef={descriptionInputRef}
              suggestedCategory={suggestedCategory}
              onAcceptSuggestion={() => {
                if (suggestedCategory) setCategory(suggestedCategory.id);
              }}
            />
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
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheetPanel: {
    // Sits in the keyboard's place: anchored to the bottom, capped to roughly
    // one keyboard's height, and scrollable when the list is longer.
    // Background comes from the `bg-card` NativeWind token so it follows the
    // active theme.
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 12,
    maxHeight: 340,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  amountText: {
    fontSize: 34,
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
