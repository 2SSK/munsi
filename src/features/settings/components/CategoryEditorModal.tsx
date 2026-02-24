import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable } from 'react-native';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { Button } from '@/components/ui/button';
import { cn } from '@/shared/utils/cn';

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: { id: string; name: string; parentId?: string | null } | null;
}

export default function CategoryEditorModal({ visible, onClose, editing }: Props) {
  const categories = usePersonalStore((s) => s.categories);
  const createCategoryLocal = usePersonalStore((s) => s.createCategoryLocal);
  const updateCategoryLocal = usePersonalStore((s) => s.updateCategoryLocal);

  const [name, setName] = useState(editing?.name ?? '');
  const [parentId, setParentId] = useState<string | null | undefined>(editing?.parentId ?? null);

  useEffect(() => {
    setName(editing?.name ?? '');
    setParentId(editing?.parentId ?? null);
  }, [editing, visible]);

  const handleSave = useCallback(async () => {
    if (!name.trim()) return;
    if (editing) {
      await updateCategoryLocal(editing.id, { name: name.trim(), parentId });
    } else {
      const id = `cat_${Date.now()}`;
      await createCategoryLocal({ id, name: name.trim(), parentId: parentId ?? null });
    }
    onClose();
  }, [createCategoryLocal, editing, name, onClose, parentId, updateCategoryLocal]);

  const parentOptions = useMemo(() => categories.filter((c) => c.id !== editing?.id), [categories, editing]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <View className="p-4 bg-card rounded-t-2xl border-t border-muted-foreground/10">
          <Text className="text-lg font-semibold mb-2">{editing ? 'Edit Category' : 'New Category'}</Text>
          <Text className="text-xs text-muted-foreground mb-1">Name</Text>
          <TextInput value={name} onChangeText={setName} className="bg-card/90 rounded-md px-3 py-2 mb-3" placeholder="e.g. Groceries" />

          <Text className="text-xs text-muted-foreground mb-1">Parent</Text>
          <View className="flex-row gap-2 mb-4">
            <Pressable onPress={() => setParentId(null)} className={cn('px-3 py-2 rounded-md', parentId == null ? 'bg-primary' : 'bg-secondary')}>
              <Text className={parentId == null ? 'text-primary-foreground' : 'text-foreground'}>None</Text>
            </Pressable>
            {parentOptions.map((p) => (
              <Pressable key={p.id} onPress={() => setParentId(p.id)} className={cn('px-3 py-2 rounded-md', parentId === p.id ? 'bg-primary' : 'bg-secondary')}>
                <Text className={parentId === p.id ? 'text-primary-foreground' : 'text-foreground'}>{p.name}</Text>
              </Pressable>
            ))}
          </View>

          <View className="flex-row justify-end gap-2">
            <Button variant="ghost" onPress={onClose}>Cancel</Button>
            <Button onPress={handleSave}>{editing ? 'Save' : 'Create'}</Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
