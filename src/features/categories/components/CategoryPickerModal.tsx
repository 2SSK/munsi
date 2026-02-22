import React, { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { FlashList } from '@shopify/flash-list';
import type { Category } from '../types';

interface Props {
  visible?: boolean;
  onClose?: () => void;
  categories: Category[];
  onSelect: (c: Category) => void;
}

export function CategoryPickerModal({ visible = true, onClose, categories, onSelect }: Props) {
  const [q, setQ] = useState('');
  const filtered = categories.filter(c => c.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <DialogContent>
      <DialogTitle>Select Category</DialogTitle>
      <View className="p-4">
        <TextInput placeholder="Search" value={q} onChangeText={setQ} className="border p-2 rounded mb-4" />
        <FlashList
          data={filtered}
          renderItem={({ item }) => (
            <Pressable onPress={() => { onSelect(item); onClose?.(); }} className="p-3 border-b">
              <Text>{item.name}</Text>
            </Pressable>
          )}
          // @ts-expect-error
          estimatedItemSize={48}
          keyExtractor={(i) => i.id}
        />
      </View>
    </DialogContent>
  );
}

export default CategoryPickerModal;
