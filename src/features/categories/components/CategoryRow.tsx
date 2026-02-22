import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils';
import type { Category } from '../types';
import { Pencil } from 'lucide-react-native';

interface Props {
  category: Category;
  onEdit?: (c: Category) => void;
  onDelete?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
}

export function CategoryRow({ category, onEdit, onDelete, onMoveUp, onMoveDown }: Props) {
  return (
    <View className="flex-row items-center justify-between p-3">
      <View className="flex-row items-center gap-3">
        <View className={cn('w-10 h-10 rounded-md items-center justify-center', category.color ?? 'bg-gray-200')}>
          {category.icon ? <Icon as={(Pencil as any)} size={18} /> : <Text accessibilityLabel="category-initial">{category.name?.[0] ?? '?'}</Text>}
        </View>
        <View>
          <Text className="text-base">{category.name}</Text>
          {category.parent_id ? <Text className="text-sm text-gray-500">Subcategory</Text> : null}
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <Pressable accessibilityLabel={`edit-${category.id}`} onPress={() => onEdit?.(category)} className="p-2">
          <Icon as={Pencil as any} />
        </Pressable>
        <Pressable accessibilityLabel={`up-${category.id}`} onPress={() => onMoveUp?.(category.id)} className="p-2">
          <Text>↑</Text>
        </Pressable>
        <Pressable accessibilityLabel={`down-${category.id}`} onPress={() => onMoveDown?.(category.id)} className="p-2">
          <Text>↓</Text>
        </Pressable>
        <Pressable accessibilityLabel={`delete-${category.id}`} onPress={() => onDelete?.(category.id)} className="p-2">
          <Text className="text-destructive">Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default CategoryRow;
