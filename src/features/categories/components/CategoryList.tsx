import React from 'react';
import { View, Text } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import type { Category } from '../types';
import CategoryRow from './CategoryRow';

interface Props {
  categories: Category[];
  onEdit?: (c: Category) => void;
  onDelete?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
}

export function CategoryList({ categories, onEdit, onDelete, onMoveUp, onMoveDown }: Props) {
  if (!categories.length) return <Text className="p-4 text-center text-gray-500">No categories yet</Text>;

  return (
    <FlashList
      data={categories}
      renderItem={({ item }) => (
        <CategoryRow category={item} onEdit={onEdit} onDelete={onDelete} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />
      )}
      // @ts-expect-error - some versions of flash-list use estimatedItemSize prop
      estimatedItemSize={60}
      keyExtractor={(i) => i.id}
    />
  );
}

export default CategoryList;
