/**
 * Categories Settings Screen
 *
 * Manage expense/income categories with parent/subcategory support.
 * Data persisted to AsyncStorage (frontend-only mode).
 *
 * @module app/setting/categories
 */

import type { LucideIcon } from 'lucide-react-native';
import React, { useCallback, useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActionSheetIOS,
  Alert,
  Platform,
} from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Tag,
  Pencil,
  Trash2,
} from "lucide-react-native";

import { SettingsHeader } from "@/shared/components/settings";
import { Icon } from "@/shared/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";
import { usePersonalStore } from "@/features/personal/stores/personalStore";
import {
  resolveCategoryIcon,
  resolveIconName,
} from "@/features/personal/constants/categoryIcons";
import CategoryEditorModal from "@/features/settings/components/CategoryEditorModal";
import type { CategoryType } from "@/types/category";
import { useTranslation } from "react-i18next";

type CategoryItem = {
  id: string;
  name: string;
  color: string;
  icon?: LucideIcon;
  type?: CategoryType;
  parentId?: string | null;
};

/** Section order; labels are `transactionTypes.<type>`. */
const TYPE_GROUPS: { type: CategoryType }[] = [
  { type: "expense" },
  { type: "income" },
  { type: "transfer" },
];

/**
 * A category's own colour (data, not theme) at low opacity, for its icon tile.
 * Non-hex values fall back to the neutral secondary token.
 */
function tintOf(color: string | undefined, fallback: string): string {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return `${color}26`;
  return fallback;
}

export default function CategoriesSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const { t } = useTranslation();

  const categories = usePersonalStore((s) => s.categories);
  const fetchCategories = usePersonalStore((s) => s.fetchCategories);
  const deleteCategory = usePersonalStore((s) => s.deleteCategory);

  const [editing, setEditing] = useState<{
    id: string;
    name: string;
    type?: "expense" | "income";
    color?: string;
    iconName?: string;
    parentId?: string | null;
  } | null>(null);
  const [initialParentId, setInitialParentId] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [expandedParents, setExpandedParents] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Separate parents and children
  const parents = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );

  // Parents grouped by type, in a fixed order; empty groups are dropped.
  const parentGroups = useMemo(
    () =>
      TYPE_GROUPS.map((g) => ({
        ...g,
        items: parents.filter((p) => (p.type ?? "expense") === g.type),
      })).filter((g) => g.items.length > 0),
    [parents]
  );

  const childrenMap = useMemo(() => {
    const map: Record<string, typeof categories> = {};
    categories.forEach((c) => {
      if (c.parentId) {
        map[c.parentId] = map[c.parentId] || [];
        map[c.parentId].push(c);
      }
    });
    return map;
  }, [categories]);

  const toggleExpand = useCallback((parentId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setExpandedParents((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) {
        next.delete(parentId);
      } else {
        next.add(parentId);
      }
      return next;
    });
  }, []);

  const openNew = useCallback((parentId?: string | null) => {
    setInitialParentId(parentId ?? null);
    setEditing(null);
    setModalVisible(true);
  }, []);

  const handleEdit = useCallback(
    (c: {
      id: string;
      name: string;
      type?: CategoryType;
      color?: string;
      icon?: LucideIcon;
      parentId?: string | null;
    }) => {
      setInitialParentId(c.parentId ?? null);
      setEditing({
        id: c.id,
        name: c.name,
        // Editor only manages expense/income; transfer is system-driven
        type: c.type === "income" ? "income" : "expense",
        color: c.color,
        iconName: resolveIconName(c.icon),
        parentId: c.parentId,
      });
      setModalVisible(true);
    },
    []
  );

  const handleDelete = useCallback(
    (category: { id: string; name: string }) => {
      const hasChildren = (childrenMap[category.id] || []).length > 0;

      const doDelete = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        deleteCategory(category.id);
      };

      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            title: t("settings.categories.deleteTitle", { name: category.name }),
            message: hasChildren
              ? t("settings.categories.deleteKeepsChildren")
              : undefined,
            options: [t("common.cancel"), t("common.delete")],
            destructiveButtonIndex: 1,
            cancelButtonIndex: 0,
          },
          (index) => {
            if (index === 1) doDelete();
          }
        );
      } else {
        Alert.alert(
          t("settings.categories.deleteTitle", { name: category.name }),
          hasChildren
            ? t("settings.categories.deleteKeepsChildren")
            : undefined,
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("common.delete"), style: "destructive", onPress: doDelete },
          ]
        );
      }
    },
    [childrenMap, deleteCategory, t]
  );

  const handleLongPress = useCallback(
    (category: {
      id: string;
      name: string;
      parentId?: string | null;
      type?: CategoryType;
      color?: string;
      icon?: LucideIcon;
    }) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            options: [t("common.cancel"), t("common.edit"), t("common.delete")],
            destructiveButtonIndex: 2,
            cancelButtonIndex: 0,
          },
          (index) => {
            if (index === 1) handleEdit(category);
            if (index === 2) handleDelete(category);
          }
        );
      } else {
        Alert.alert(category.name, t("settings.categories.chooseAction"), [
          { text: t("common.edit"), onPress: () => handleEdit(category) },
          {
            text: t("common.delete"),
            style: "destructive",
            onPress: () => handleDelete(category),
          },
          { text: t("common.cancel"), style: "cancel" },
        ]);
      }
    },
    [handleDelete, handleEdit, t]
  );

  const renderActions = (item: CategoryItem, compact = false) => (
    <View className="flex-row items-center">
      <TouchableOpacity
        onPress={() => handleEdit(item)}
        activeOpacity={0.6}
        hitSlop={4}
        className="w-9 h-9 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel={t("settings.categories.editA11y", { name: item.name })}
      >
        <Icon as={Pencil} size={compact ? 14 : 16} className="text-muted-foreground" />
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => handleDelete(item)}
        activeOpacity={0.6}
        hitSlop={4}
        className="w-9 h-9 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel={t("settings.categories.deleteA11y", { name: item.name })}
      >
        <Icon as={Trash2} size={compact ? 14 : 16} className="text-expense" />
      </TouchableOpacity>
    </View>
  );

  const renderParent = (item: CategoryItem, isFirst: boolean) => {
    const children = childrenMap[item.id] || [];
    const hasChildren = children.length > 0;
    const isExpanded = expandedParents.has(item.id);
    // Category icons are drawn raw with the category's own colour (data), so
    // they render correctly on native without a className.
    const ItemIcon = item.icon ?? resolveCategoryIcon(item.name);
    const itemColor = item.color || colors["muted-foreground"];

    return (
      <View key={item.id} className={cn("w-full", !isFirst && "border-t border-border")}>
        {/* Parent Row */}
        <TouchableOpacity
          onPress={() => hasChildren && toggleExpand(item.id)}
          onLongPress={() => handleLongPress(item)}
          activeOpacity={0.6}
          className="w-full pl-4 pr-2 py-3.5 flex-row items-center gap-3"
          accessibilityRole="button"
          accessibilityLabel={
            hasChildren
              ? t("settings.categories.categoryWithChildrenA11y", { name: item.name, count: children.length })
              : t("settings.categories.categoryA11y", { name: item.name })
          }
        >
          <View
            className="w-10 h-10 rounded-xl items-center justify-center"
            style={{ backgroundColor: tintOf(item.color, colors.secondary) }}
          >
            <ItemIcon size={18} color={itemColor} />
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
              {item.name}
            </Text>
            {hasChildren ? (
              <Text className="font-sans text-[13px] text-muted-foreground mt-0.5">
                <Text className="font-mono tabular-nums">{children.length}</Text>
                {" "}
                {t("settings.categories.subcategoryNoun", { count: children.length })}
              </Text>
            ) : null}
          </View>

          {renderActions(item)}

          {hasChildren ? (
            <View className="w-6 items-center">
              <Icon
                as={isExpanded ? ChevronDown : ChevronRight}
                size={18}
                className="text-muted-foreground"
              />
            </View>
          ) : (
            <View className="w-6" />
          )}
        </TouchableOpacity>

        {/* Subcategories: indented, hairline starts at the indent */}
        {hasChildren && isExpanded && (
          <View className="pl-[68px]">
            {children.map((child) => {
              const ChildIcon = child.icon ?? resolveCategoryIcon(child.name);
              return (
                <TouchableOpacity
                  key={child.id}
                  onLongPress={() => handleLongPress(child)}
                  activeOpacity={0.6}
                  className="w-full pr-2 py-2.5 flex-row items-center gap-3 border-t border-border"
                >
                  <ChildIcon size={16} color={child.color || colors["muted-foreground"]} />
                  <Text className="font-sans flex-1 text-[15px] text-foreground" numberOfLines={1}>
                    {child.name}
                  </Text>
                  {renderActions(child, true)}
                  <View className="w-6" />
                </TouchableOpacity>
              );
            })}

            {/* Add subcategory */}
            <TouchableOpacity
              onPress={() => openNew(item.id)}
              activeOpacity={0.6}
              className="w-full h-11 flex-row items-center gap-3 border-t border-border"
            >
              <Icon as={Plus} size={16} className="text-primary" />
              <Text className="font-sans text-[15px] text-primary">
                {t("settings.categories.addSubcategory")}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
        <SettingsHeader
          title={t("settings.categories.title")}
          className={CONTENT_COLUMN_CLASS}
          rightElement={
            <TouchableOpacity
              onPress={() => openNew()}
              activeOpacity={0.6}
              className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel={t("settings.categories.addCategory")}
            >
              <Icon as={Plus} size={22} className="text-foreground" />
            </TouchableOpacity>
          }
        />

        {categories.length === 0 ? (
          <View className={cn("flex-1 items-center justify-center px-5 py-20", CONTENT_COLUMN_CLASS)}>
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={Tag} size={28} className="text-muted-foreground" />
            </View>
            <Text className="text-[15px] font-sans-medium text-foreground mb-1">
              {t("settings.categories.emptyTitle")}
            </Text>
            <Text className="font-sans text-[13px] text-muted-foreground text-center mb-4">
              {t("settings.categories.emptyBody")}
            </Text>
            <TouchableOpacity
              onPress={() => openNew()}
              activeOpacity={0.8}
              className="flex-row items-center gap-2 px-5 h-11 bg-primary rounded-full"
            >
              <Icon as={Plus} size={18} className="text-primary-foreground" />
              <Text className="text-[15px] text-primary-foreground font-sans-semibold">
                {t("settings.categories.createCategory")}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            className={cn("flex-1", CONTENT_COLUMN_CLASS)}
            contentContainerClassName="px-5 pt-2 gap-6"
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            showsVerticalScrollIndicator={false}
          >
            {parentGroups.map((group) => (
              <View key={group.type} className="gap-2">
                <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t(`transactionTypes.${group.type}`)}
                </Text>
                <View className="bg-card rounded-2xl border border-border overflow-hidden">
                  {group.items.map((item, index) => renderParent(item, index === 0))}
                </View>
              </View>
            ))}

            <View className="gap-3">
              <TouchableOpacity
                onPress={() => openNew()}
                activeOpacity={0.8}
                className="bg-secondary rounded-full h-12 flex-row items-center justify-center gap-2"
              >
                <Icon as={Plus} size={18} className="text-foreground" />
                <Text className="text-[15px] font-sans-semibold text-foreground">
                  {t("settings.categories.addCategory")}
                </Text>
              </TouchableOpacity>
              <Text className="font-sans text-[13px] text-muted-foreground text-center">
                {t("settings.categories.longPressHint")}
              </Text>
            </View>
          </ScrollView>
        )}

        <CategoryEditorModal
          visible={modalVisible}
          onClose={() => {
            setModalVisible(false);
            setEditing(null);
            setInitialParentId(null);
          }}
          editing={editing}
          initialParentId={initialParentId}
        />
      </SafeAreaView>
    </>
  );
}
