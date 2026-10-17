import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Plus } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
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
    <View className="flex-1 bg-background px-5 pt-2">
      <View className="flex-row items-center h-14 mb-2">
        <Text className="flex-1 text-[17px] font-semibold text-foreground">Categories</Text>
        <TouchableOpacity
          onPress={() => openEditor()}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Add category"
          className="flex-row items-center gap-1.5 h-11 px-4 rounded-full bg-primary"
        >
          <Icon as={Plus} size={16} className="text-primary-foreground" />
          <Text className="text-[15px] font-semibold text-primary-foreground">Add</Text>
        </TouchableOpacity>
      </View>

      <CategoryList categories={categories} onEdit={(c) => openEditor(c)} onDelete={onDelete} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />

      {isEditorOpen && (
        <CategoryEditorModal visible={isEditorOpen} onClose={() => setEditorOpen(false)} editing={editing} />
      )}
    </View>
  );
}

export default ManageCategoriesScreen;
