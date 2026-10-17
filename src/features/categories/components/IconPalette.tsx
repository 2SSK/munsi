import React from 'react';
import { View, Pressable } from 'react-native';
import { Heart, Pencil, Star } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils';

interface Props {
  selected?: string | null;
  onSelect: (icon: string) => void;
}

const ICONS: { name: string; icon: LucideIcon }[] = [
  { name: 'Pencil', icon: Pencil },
  { name: 'Star', icon: Star },
  { name: 'Heart', icon: Heart },
];

export function IconPalette({ selected, onSelect }: Props) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {ICONS.map(({ name, icon }) => {
        const isSelected = selected === name;
        return (
          <Pressable
            key={name}
            onPress={() => onSelect(name)}
            accessibilityRole="button"
            accessibilityLabel={`${name} icon`}
            accessibilityState={{ selected: isSelected }}
            className={cn(
              'w-11 h-11 rounded-xl bg-secondary items-center justify-center border',
              isSelected ? 'border-primary' : 'border-transparent',
            )}
          >
            <Icon
              as={icon}
              size={18}
              className={isSelected ? 'text-primary' : 'text-secondary-foreground'}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

export default IconPalette;
