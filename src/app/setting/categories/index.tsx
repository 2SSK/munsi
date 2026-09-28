/**
 * Categories Settings Screen
 *
 * Manage expense/income categories with parent/subcategory support.
 * Data persisted to AsyncStorage (frontend-only mode).
 *
 * @module app/setting/categories
 */

import React, { useCallback, useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  ActionSheetIOS,
  Alert,
  Platform,
} from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Tag,
  Pencil,
  Trash2,
} from "lucide-react-native";

import { SettingsHeader } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { usePersonalStore } from "@/features/personal/stores/personalStore";
import {
  resolveCategoryIcon,
  resolveIconName,
} from "@/features/personal/constants/categoryIcons";
import CategoryEditorModal from "@/features/settings/components/CategoryEditorModal";
import type { CategoryType } from "@/types/category";

export default function CategoriesSettingsScreen() {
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
      icon?: any;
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
            title: `Delete "${category.name}"?`,
            message: hasChildren
              ? "Subcategories will be kept and moved to the top level."
              : undefined,
            options: ["Cancel", "Delete"],
            destructiveButtonIndex: 1,
            cancelButtonIndex: 0,
          },
          (index) => {
            if (index === 1) doDelete();
          }
        );
      } else {
        Alert.alert(
          `Delete "${category.name}"?`,
          hasChildren
            ? "Subcategories will be kept and moved to the top level."
            : undefined,
          [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: doDelete },
          ]
        );
      }
    },
    [childrenMap, deleteCategory]
  );

  const handleLongPress = useCallback(
    (category: {
      id: string;
      name: string;
      parentId?: string | null;
      type?: CategoryType;
      color?: string;
      icon?: any;
    }) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            options: ["Cancel", "Edit", "Delete"],
            destructiveButtonIndex: 2,
            cancelButtonIndex: 0,
          },
          (index) => {
            if (index === 1) handleEdit(category);
            if (index === 2) handleDelete(category);
          }
        );
      } else {
        Alert.alert(category.name, "Choose an action", [
          { text: "Edit", onPress: () => handleEdit(category) },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => handleDelete(category),
          },
          { text: "Cancel", style: "cancel" },
        ]);
      }
    },
    [handleDelete, handleEdit]
  );

  const renderParent = ({
    item,
  }: {
    item: {
      id: string;
      name: string;
      color: string;
      icon?: any;
      type?: CategoryType;
      parentId?: string | null;
    };
  }) => {
    const children = childrenMap[item.id] || [];
    const hasChildren = children.length > 0;
    const isExpanded = expandedParents.has(item.id);
    const itemIcon = item.icon ?? resolveCategoryIcon(item.name);

    return (
      <View className="mb-2">
        {/* Parent Row */}
        <Pressable
          onPress={() => hasChildren && toggleExpand(item.id)}
          onLongPress={() => handleLongPress(item)}
          className="flex-row items-center justify-between bg-card rounded-xl px-4 py-3 border border-border/30"
          accessibilityRole="button"
          accessibilityLabel={`${item.name} category${hasChildren ? `, ${children.length} subcategories` : ""}`}
        >
          <View className="flex-row items-center gap-3 flex-1">
            {hasChildren ? (
              <Icon
                as={isExpanded ? ChevronDown : ChevronRight}
                size={18}
                className="text-muted-foreground"
              />
            ) : (
              <View className="w-[18px]" />
            )}
            <View
              className="w-8 h-8 rounded-full items-center justify-center"
              style={{ backgroundColor: item.color || "#9ca3af" }}
            >
              <Icon as={itemIcon} size={16} className="text-white" />
            </View>
            <Text className="font-semibold text-foreground flex-1">
              {item.name}
            </Text>
            <Text className="text-[10px] uppercase text-muted-foreground mr-2">
              {item.type ?? "expense"}
            </Text>
            {hasChildren && (
              <Text className="text-xs text-muted-foreground mr-2">
                {children.length}
              </Text>
            )}
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => handleEdit(item)}
              hitSlop={8}
              className="p-2 rounded-lg bg-secondary/50"
            >
              <Icon as={Pencil} size={14} className="text-muted-foreground" />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              hitSlop={8}
              className="p-2 rounded-lg bg-destructive/10"
            >
              <Icon as={Trash2} size={14} className="text-destructive" />
            </Pressable>
          </View>
        </Pressable>

        {/* Subcategories */}
        {hasChildren && isExpanded && (
          <View className="ml-6 mt-1 pl-4 border-l-2 border-border/30">
            {children.map((child) => (
              <Pressable
                key={child.id}
                onLongPress={() => handleLongPress(child)}
                className="flex-row items-center justify-between py-2.5 px-3 bg-secondary/30 rounded-lg mb-1"
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <View
                    className="w-6 h-6 rounded-full items-center justify-center"
                    style={{ backgroundColor: child.color || "#9ca3af" }}
                  >
                    <Icon
                      as={child.icon ?? resolveCategoryIcon(child.name)}
                      size={12}
                      className="text-white"
                    />
                  </View>
                  <Text className="text-foreground">{child.name}</Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Pressable
                    onPress={() => handleEdit(child)}
                    hitSlop={8}
                    className="p-1.5 md:p-3"
                  >
                    <Icon
                      as={Pencil}
                      size={12}
                      className="text-muted-foreground"
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(child)}
                    hitSlop={8}
                    className="p-1.5 md:p-3"
                  >
                    <Icon as={Trash2} size={12} className="text-destructive" />
                  </Pressable>
                </View>
              </Pressable>
            ))}

            {/* Add subcategory button */}
            <Pressable
              onPress={() => openNew(item.id)}
              className="flex-row items-center gap-2 py-2 px-3 md:py-3"
            >
              <Icon as={Plus} size={14} className="text-primary" />
              <Text className="text-primary text-sm">Add subcategory</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
        <View className="flex-1 bg-background">
          <SettingsHeader title="Categories" className={CONTENT_COLUMN_CLASS} />

          <View className={cn("flex-1 px-4 pt-4", CONTENT_COLUMN_CLASS)}>
            {categories.length === 0 ? (
              <View className="flex-1 items-center justify-center py-20">
                <View className="bg-secondary/50 p-4 rounded-full mb-4">
                  <Icon as={Tag} size={32} className="text-muted-foreground" />
                </View>
                <Text className="text-lg font-semibold text-foreground mb-1">
                  No categories yet
                </Text>
                <Text className="text-sm text-muted-foreground text-center mb-4">
                  Create categories to organize your transactions
                </Text>
                <Pressable
                  onPress={() => openNew()}
                  className="flex-row items-center gap-2 px-4 py-2 bg-primary rounded-full md:py-3"
                >
                  <Icon
                    as={Plus}
                    size={18}
                    className="text-primary-foreground"
                  />
                  <Text className="text-primary-foreground font-semibold">
                    Create Category
                  </Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                data={parents}
                keyExtractor={(item) => item.id}
                renderItem={renderParent}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 100 }}
                ListFooterComponent={
                  <>
                    {/* Add new parent category button */}
                    <Pressable
                      onPress={() => openNew()}
                      className="flex-row items-center justify-center gap-2 mt-4 py-3 bg-primary/10 rounded-xl border border-primary/20 md:min-h-11"
                    >
                      <Icon as={Plus} size={18} className="text-primary" />
                      <Text className="text-primary font-semibold">
                        Add Category
                      </Text>
                    </Pressable>
                    <Text className="text-xs text-muted-foreground text-center mt-4">
                      Long-press a category for more options
                    </Text>
                  </>
                }
              />
            )}
          </View>
        </View>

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
