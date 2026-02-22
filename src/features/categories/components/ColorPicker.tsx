import React from 'react';
import { View, Pressable } from 'react-native';

interface Props {
  value?: string | null;
  onChange: (c: string) => void;
}

const COLORS = ['bg-red-400', 'bg-blue-400', 'bg-green-400', 'bg-yellow-300', 'bg-gray-300'];

export function ColorPicker({ value, onChange }: Props) {
  return (
    <View className="flex-row gap-2">
      {COLORS.map((c) => (
        <Pressable key={c} onPress={() => onChange(c)} className={`w-8 h-8 rounded ${c}`} />
      ))}
    </View>
  );
}

export default ColorPicker;
