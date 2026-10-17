import React from 'react';
import { View, Pressable } from 'react-native';
import { cn } from '@/shared/utils';

interface Props {
  value?: string | null;
  onChange: (c: string) => void;
}

/**
 * Category colours are user data (stored on the row), not theme tokens, so
 * they are plain hex values applied through `style`, never palette classes.
 */
const COLORS = ['#f7768e', '#7aa2f7', '#9ece6a', '#e0af68', '#737aa2'];

export function ColorPicker({ value, onChange }: Props) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {COLORS.map((c) => {
        const selected = value?.toLowerCase() === c.toLowerCase();
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            accessibilityRole="button"
            accessibilityLabel={`color ${c}`}
            accessibilityState={{ selected }}
            className={cn(
              'w-11 h-11 rounded-full items-center justify-center border-2',
              selected ? 'border-primary' : 'border-transparent',
            )}
          >
            <View className="w-8 h-8 rounded-full" style={{ backgroundColor: c }} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default ColorPicker;
