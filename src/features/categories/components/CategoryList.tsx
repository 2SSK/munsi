import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { cn } from '@/shared/utils';
import type { Category, CategoryType } from '../types';
import CategoryRow from './CategoryRow';

interface Props {
  categories: Category[];
  onEdit?: (c: Category) => void;
  onDelete?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
}

const TYPE_LABELS: { type: CategoryType; label: string }[] = [
  { type: 'expense', label: 'Expense' },
  { type: 'income', label: 'Income' },
  { type: 'transfer', label: 'Transfer' },
];

type ListItem =
  | { kind: 'header'; key: string; label: string }
  | { kind: 'row'; key: string; category: Category; isFirst: boolean; isLast: boolean };

/**
 * Flattens categories into micro-labelled groups by type. Within a group the
 * incoming order is kept (it is the reorder order), so move up/down still act
 * on the same array the screen hands to `reorder`.
 */
function toListItems(categories: Category[]): ListItem[] {
  const items: ListItem[] = [];
  for (const { type, label } of TYPE_LABELS) {
    const group = categories.filter((c) => (c.type ?? 'expense') === type);
    if (!group.length) continue;
    items.push({ kind: 'header', key: `header-${type}`, label });
    group.forEach((category, i) => {
      items.push({
        kind: 'row',
        key: category.id,
        category,
        isFirst: i === 0,
        isLast: i === group.length - 1,
      });
    });
  }
  return items;
}

export function CategoryList({ categories, onEdit, onDelete, onMoveUp, onMoveDown }: Props) {
  const items = useMemo(() => toListItems(categories), [categories]);

  if (!categories.length) {
    return <Text className="p-4 text-center text-[13px] text-muted-foreground">No categories yet</Text>;
  }

  return (
    <FlashList
      data={items}
      getItemType={(item) => item.kind}
      renderItem={({ item, index }) =>
        item.kind === 'header' ? (
          <Text
            className={cn(
              'px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground',
              index > 0 && 'pt-6',
            )}
          >
            {item.label}
          </Text>
        ) : (
          // One visual card per group, stitched from per-row slices: sides on
          // every row, rounded top on the first, rounded bottom on the last.
          <View
            className={cn(
              'bg-card border-x border-border overflow-hidden',
              item.isFirst && 'border-t rounded-t-2xl',
              item.isLast && 'border-b rounded-b-2xl',
            )}
          >
            <CategoryRow
              category={item.category}
              isFirst={item.isFirst}
              onEdit={onEdit}
              onDelete={onDelete}
              onMoveUp={onMoveUp}
              onMoveDown={onMoveDown}
            />
          </View>
        )
      }
      // @ts-expect-error - some versions of flash-list use estimatedItemSize prop
      estimatedItemSize={60}
      keyExtractor={(i) => i.key}
    />
  );
}

export default CategoryList;
