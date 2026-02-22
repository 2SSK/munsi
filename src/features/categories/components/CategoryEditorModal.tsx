import React, { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { DialogContent, DialogTitle, DialogFooter } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import useCategories from '../hooks/useCategories';
import { Category } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: Category | null;
}

export function CategoryEditorModal({ visible, onClose, editing }: Props) {
  const { create, update, categories } = useCategories();
  const [name, setName] = useState(editing?.name ?? '');
  const [parentId, setParentId] = useState<string | null>(editing?.parent_id ?? null);

  // update form when editing changes
  React.useEffect(() => {
    setName(editing?.name ?? '');
    setParentId(editing?.parent_id ?? null);
  }, [editing]);

  const onSave = async () => {
    try {
      if (editing) await update(editing.id, { name, parent_id: parentId });
      else await create({ name, parent_id: parentId });
      onClose();
    } catch (err) {
      console.error('[CategoryEditor] save failed', err);
    }
  };

  return (
    <DialogContent>
      <DialogTitle>{editing ? 'Edit Category' : 'New Category'}</DialogTitle>
      <View className="p-4">
        <Text className="mb-2">Name</Text>
        <TextInput accessibilityLabel="category-name" value={name} onChangeText={setName} className="border p-2 rounded mb-4" />

        <Text className="mb-2">Parent (optional)</Text>
        <View className="border p-2 rounded mb-4">
          <Text>{categories.find(c => c.id === parentId)?.name ?? 'None'}</Text>
        </View>

        <DialogFooter>
          <Button variant="outline" onPress={onClose}>Cancel</Button>
          <Button onPress={onSave}>{editing ? 'Save' : 'Create'}</Button>
        </DialogFooter>
      </View>
    </DialogContent>
  );
}

export default CategoryEditorModal;
