import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { ChevronDown, ChevronUp, Pencil, Tag, Trash2 } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils';
import { getColors } from '@/shared/theme';
import { useTheme } from '@/providers';
import type { Category } from '../types';

interface Props {
  category: Category;
  onEdit?: (c: Category) => void;
  onDelete?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
  /** First row of its group: no top hairline. */
  isFirst?: boolean;
}

const HEX = /^#[0-9a-f]{6}$/i;

// 36pt + 4pt hitSlop on each side = the 44pt floor.
const ACTION_CLASS = 'w-9 h-9 rounded-full items-center justify-center';
const ACTION_HIT_SLOP = 4;

export function CategoryRow({ category, onEdit, onDelete, onMoveUp, onMoveDown, isFirst = true }: Props) {
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const isChild = !!category.parent_id;
  // The category's own colour is data: tint the tile with it, draw the glyph
  // in it. Anything that is not a hex value falls back to the neutral tile.
  const own = category.color && HEX.test(category.color) ? category.color : null;
  const tileSize = isChild ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';

  return (
    <View
      className={cn(
        'flex-row items-center gap-3 py-3 pr-2',
        isChild ? 'ml-[60px]' : 'pl-4',
        !isFirst && 'border-t border-border',
      )}
    >
      <View
        className={cn(tileSize, 'items-center justify-center', !own && 'bg-secondary')}
        style={own ? { backgroundColor: `${own}26` } : undefined}
      >
        {category.icon ? (
          <Tag size={isChild ? 14 : 18} color={own ?? colors['secondary-foreground']} />
        ) : (
          <Text
            accessibilityLabel="category-initial"
            className="text-[15px] font-semibold"
            style={{ color: own ?? colors['secondary-foreground'] }}
          >
            {category.name?.[0] ?? '?'}
          </Text>
        )}
      </View>

      <View className="flex-1">
        <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
          {category.name}
        </Text>
        {isChild ? <Text className="text-[13px] text-muted-foreground mt-0.5">Subcategory</Text> : null}
      </View>

      <View className="flex-row items-center">
        <TouchableOpacity accessibilityLabel={`edit-${category.id}`} onPress={() => onEdit?.(category)} activeOpacity={0.6} hitSlop={ACTION_HIT_SLOP} className={ACTION_CLASS}>
          <Icon as={Pencil} size={16} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity accessibilityLabel={`up-${category.id}`} onPress={() => onMoveUp?.(category.id)} activeOpacity={0.6} hitSlop={ACTION_HIT_SLOP} className={ACTION_CLASS}>
          <Icon as={ChevronUp} size={16} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity accessibilityLabel={`down-${category.id}`} onPress={() => onMoveDown?.(category.id)} activeOpacity={0.6} hitSlop={ACTION_HIT_SLOP} className={ACTION_CLASS}>
          <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
        </TouchableOpacity>
        <TouchableOpacity accessibilityLabel={`delete-${category.id}`} onPress={() => onDelete?.(category.id)} activeOpacity={0.6} hitSlop={ACTION_HIT_SLOP} className={ACTION_CLASS}>
          <Icon as={Trash2} size={16} className="text-expense" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default CategoryRow;
