import React from 'react';
import { View, Pressable, Text } from 'react-native';
import { Icon } from '@/shared/ui/icon';
import { Pencil } from 'lucide-react-native';

interface Props {
  selected?: string | null;
  onSelect: (icon: string) => void;
}

const ICONS = ['Pencil', 'Star', 'Heart'];

export function IconPalette({ selected, onSelect }: Props) {
  return (
    <View className="flex-row gap-2">
      {ICONS.map((i) => (
        <Pressable key={i} onPress={() => onSelect(i)} className="p-2 rounded bg-gray-100">
          <Icon as={Pencil as any} />
          <Text className="sr-only">{i}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default IconPalette;
