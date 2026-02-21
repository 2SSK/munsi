/**
 * CategoryRow Component
 *
 * A placeholder row component for category selection.
 * Will be implemented with full category selection functionality later.
 */

import React, { memo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronRight, Tag } from 'lucide-react-native';
import { cn } from '@/shared/utils';
import { Icon } from '@/components/ui/icon';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface CategoryRowProps {
  /** Currently selected category */
  selectedCategory?: Category | null;
  /** Callback when category row is pressed */
  onPress: () => void;
  /** Whether the row is disabled */
  disabled?: boolean;
  /** Placeholder text when no category selected */
  placeholder?: string;
  /** Custom container class name */
  containerClassName?: string;
  /** Label for the field */
  label?: string;
  /** Show required indicator */
  required?: boolean;
}

function CategoryRowComponent({
  selectedCategory,
  onPress,
  disabled = false,
  placeholder = 'Select category',
  containerClassName,
  label = 'Category',
  required = false,
}: CategoryRowProps) {
  return (
    <View className={cn('bg-card rounded-xl border border-border/50', containerClassName)}>
      {/* Label */}
      <View className="px-4 pt-3 pb-1 flex-row items-center gap-1">
        <Text className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </Text>
        {required && (
          <Text className="text-destructive text-xs">*</Text>
        )}
      </View>

      {/* Category Selection Row */}
      <Pressable
        onPress={disabled ? undefined : onPress}
        className={cn(
          'flex-row items-center px-4 py-3.5 gap-3',
          disabled ? 'opacity-50' : 'active:bg-muted/50'
        )}
        disabled={disabled}
      >
        {/* Icon */}
        <View
          className={cn(
            'w-10 h-10 rounded-full items-center justify-center',
            selectedCategory ? 'bg-primary/10' : 'bg-muted'
          )}
        >
          <Icon
            as={Tag}
            size={20}
            className={selectedCategory ? 'text-primary' : 'text-muted-foreground'}
          />
        </View>

        {/* Category Name */}
        <View className="flex-1">
          <Text
            className={cn(
              'text-base font-medium',
              selectedCategory ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {selectedCategory?.name || placeholder}
          </Text>
        </View>

        {/* Chevron */}
        <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
      </Pressable>
    </View>
  );
}

export const CategoryRow = memo(CategoryRowComponent);
