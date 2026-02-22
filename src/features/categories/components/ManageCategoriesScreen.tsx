import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Button } from '@/shared/ui/button';
import useCategories from '../hooks/useCategories';
import CategoryList from './CategoryList';
import CategoryEditorModal from './CategoryEditorModal';

export function ManageCategoriesScreen() {
  const { categories, create, update, remove, reorder } = useCategories();
  const [editing, setEditing] = useState<any | null>(null);
  const [isEditorOpen, setEditorOpen] = useState(false);

  const openEditor = (cat?: any) => {
    setEditing(cat ?? null);
    setEditorOpen(true);
  };

  const onDelete = async (id: string) => {
    try { await remove(id); } catch (err) { console.error(err); }
  };

  const onMoveUp = (id: string) => {
    const idx = categories.findIndex(c => c.id === id);
    if (idx <= 0) return;
    const copy = [...categories];
    [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
    reorder(copy.map(c => c.id));
  };

  const onMoveDown = (id: string) => {
    const idx = categories.findIndex(c => c.id === id);
    if (idx < 0 || idx >= categories.length - 1) return;
    const copy = [...categories];
    [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
    reorder(copy.map(c => c.id));
  };

  return (
    <View className="flex-1 p-4">
      <View className="flex-row justify-between items-center mb-4">
        <Text className="text-lg font-semibold">Categories</Text>
        <Button onPress={() => openEditor()}>Add</Button>
      </View>

      <CategoryList categories={categories} onEdit={(c) => openEditor(c)} onDelete={onDelete} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />

      {isEditorOpen && (
        <CategoryEditorModal visible={isEditorOpen} onClose={() => setEditorOpen(false)} editing={editing} />
      )}
    </View>
  );
}

export default ManageCategoriesScreen;
