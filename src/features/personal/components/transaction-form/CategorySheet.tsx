import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Check, LayoutGrid } from "lucide-react-native";

import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils/cn";
import { buildCategoryTree, resolveCategorySelection } from "../../utils";
import type { CategoryTreeNode } from "../../utils";
import type { CategoryWithIcon } from "../../stores/personalStore";
import { useTranslation } from "react-i18next";
import { Sheet } from "@/shared/ui/sheet";

interface CategorySheetProps {
  visible: boolean;
  onClose: () => void;
  onManage: () => void;
  categories: CategoryWithIcon[];
  recent: CategoryWithIcon[];
  type: "expense" | "income";
  value: string | null;
  onChange: (id: string) => void;
}

/**
 * Two-pane category picker (after Money Manager): parents in a narrow left
 * column, the active parent's subcategories as a tile grid on the right.
 * "All" selects the parent itself; a parent without children selects on tap.
 * The form stores one id — a child id implies its parent.
 */
export function CategorySheet({
  visible,
  onClose,
  onManage,
  categories,
  recent,
  type,
  value,
  onChange,
}: CategorySheetProps) {
  const { t } = useTranslation();
  const roots = useMemo(
    () =>
      buildCategoryTree(
        categories
          .filter((c) => c.type === type)
          .map((c) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parentId ?? null })),
      ),
    [categories, type],
  );
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const selection = useMemo(() => resolveCategorySelection(roots, value), [roots, value]);

  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setActiveId(selection.parentId ?? roots[0]?.id ?? null);
  }, [visible, selection.parentId, roots]);

  const active: CategoryTreeNode | undefined = roots.find((r) => r.id === activeId);

  const choose = useCallback(
    (id: string) => {
      Haptics.selectionAsync().catch(() => undefined);
      onChange(id);
      onClose();
    },
    [onChange, onClose],
  );

  const pickParent = useCallback(
    (node: CategoryTreeNode) => {
      if (node.children.length === 0) {
        choose(node.id);
        return;
      }
      Haptics.selectionAsync().catch(() => undefined);
      setActiveId(node.id);
    },
    [choose],
  );

  const recentOfType = recent.filter((c) => c.type === type);

  return (
    <Sheet
      visible={visible}
      title={t("transactionForm.category")}
      onClose={onClose}
      heightClassName="h-[72%]"
      action={
        <Pressable onPress={onManage} hitSlop={14} accessibilityRole="button">
          <Text className="text-[14px] font-sans-medium text-primary">
            {t("transactionForm.categorySheet.manage")}
          </Text>
        </Pressable>
      }
    >
      {recentOfType.length > 0 ? (
        <View className="pb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="px-5 gap-2"
          >
            {recentOfType.map((c) => (
              <Pressable
                key={`recent-${c.id}`}
                onPress={() => choose(c.id)}
                className={cn(
                  "flex-row items-center gap-1.5 h-8 md:h-11 px-3 rounded-full",
                  c.id === value ? "bg-primary" : "bg-secondary",
                )}
              >
                {c.icon ? (
                  <Icon as={c.icon} size={13} color={c.id === value ? undefined : c.color}
                    className={c.id === value ? "text-primary-foreground" : undefined} />
                ) : null}
                <Text
                  className={cn(
                    "text-[13px] font-sans-medium",
                    c.id === value ? "text-primary-foreground" : "text-foreground",
                  )}
                >
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {roots.length === 0 ? (
        <Text className="font-sans text-[14px] text-muted-foreground text-center px-8 py-10">
          {t("transactionForm.categorySheet.empty")}
        </Text>
      ) : (
        <View className="flex-1 flex-row border-t border-border">
          {/* Parents */}
          <ScrollView className="w-[38%] grow-0 border-r border-border">
            {roots.map((node) => {
              const cat = byId.get(node.id);
              const isActive = node.id === activeId;
              const isChosen = node.id === selection.parentId;
              return (
                <Pressable
                  key={node.id}
                  onPress={() => pickParent(node)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  className={cn(
                    "flex-row items-center gap-2.5 pl-4 pr-2 py-3",
                    isActive && "bg-secondary",
                  )}
                >
                  {isActive ? (
                    <View className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary" />
                  ) : null}
                  {cat?.icon ? <Icon as={cat.icon} size={16} color={cat.color} /> : null}
                  <Text
                    className={cn(
                      "font-sans flex-1 text-[14px]",
                      isActive ? "text-foreground font-sans-semibold" : "text-secondary-foreground",
                    )}
                    numberOfLines={1}
                  >
                    {node.name}
                  </Text>
                  {isChosen && node.children.length === 0 ? (
                    <Icon as={Check} size={14} className="text-primary" />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Subcategories of the active parent */}
          <ScrollView className="flex-1" contentContainerClassName="flex-row flex-wrap p-2">
            {active ? (
              [{ id: active.id, name: t("transactionForm.categorySheet.all"), isParent: true }, ...active.children.map((c) => ({ id: c.id, name: c.name, isParent: false }))].map(
                (item) => {
                  const cat = byId.get(item.id);
                  const selected = item.id === value;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => choose(item.id)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        item.isParent
                          ? t("transactionForm.categorySheet.allA11y", { name: active.name })
                          : item.name
                      }
                      accessibilityState={{ selected }}
                      className="w-1/3 items-center py-2.5 px-1"
                    >
                      <View
                        className={cn(
                          "w-12 h-12 rounded-2xl items-center justify-center",
                          selected && "border-2 border-primary",
                        )}
                        style={{ backgroundColor: `${cat?.color ?? "#6b7280"}26` }}
                      >
                        <Icon
                          as={item.isParent ? LayoutGrid : cat?.icon ?? LayoutGrid}
                          size={20}
                          color={cat?.color}
                        />
                      </View>
                      <Text
                        className={cn(
                          "font-sans text-[12px] text-center mt-1.5",
                          selected ? "text-primary font-sans-semibold" : "text-secondary-foreground",
                        )}
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>
                    </Pressable>
                  );
                },
              )
            ) : null}
          </ScrollView>
        </View>
      )}
    </Sheet>
  );
}
