import React, { useCallback, useMemo, useState, useEffect } from 'react';
import { View, Text, Pressable, FlatList } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SettingsHeader } from '@/components/settings';
import { Button } from '@/components/ui/button';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import CategoryEditorModal from '@/features/settings/components/CategoryEditorModal';
import { Icon } from '@/components/ui/icon';
import { ChevronRight } from 'lucide-react-native';

export default function CategoriesSettings() {
  const router = useRouter();
  const categories = usePersonalStore((s) => s.categories);
  const fetchCategoriesFromStorage = usePersonalStore((s) => s.fetchCategoriesFromStorage);
  const deleteCategoryLocal = usePersonalStore((s) => s.deleteCategoryLocal);

  const [editing, setEditing] = useState<any | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  React.useEffect(() => {
    fetchCategoriesFromStorage();
  }, [fetchCategoriesFromStorage]);

  const parents = useMemo(() => categories.filter((c) => !('parentId' in c) || (c as any).parentId == null), [categories]);

  const childrenMap = useMemo(() => {
    const map: Record<string, any[]> = {};
    categories.forEach((c: any) => {
      if (c.parentId) {
        map[c.parentId] = map[c.parentId] || [];
        map[c.parentId].push(c);
      }
    });
    return map;
  }, [categories]);

  const openNew = useCallback(() => {
    setEditing(null);
    setModalVisible(true);
  }, []);

  const handleEdit = useCallback((c: any) => {
    setEditing(c);
    setModalVisible(true);
  }, []);

  const renderParent = ({ item }: { item: any }) => (
    <View className="mb-3">
      <Pressable className="flex-row items-center justify-between" onPress={() => handleEdit(item)}>
        <Text className="font-semibold text-foreground">{item.name}</Text>
        <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
      </Pressable>
      {(childrenMap[item.id] || []).map((child) => (
        <View key={child.id} className="pl-4 mt-2 flex-row items-center justify-between">
          <Text className="text-foreground">{child.name}</Text>
          <Pressable onPress={() => deleteCategoryLocal(child.id)} className="px-2 py-1 rounded-md bg-destructive/10">
            <Text className="text-destructive text-xs">Delete</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView className="flex-1 bg-card p-4">
        <SettingsHeader title="Categories" rightElement={<Pressable onPress={openNew}><Text className="text-primary font-semibold">Add</Text></Pressable>} />

        <View className="mt-4">
          <FlatList data={parents} keyExtractor={(i) => i.id} renderItem={renderParent} />
        </View>

        <CategoryEditorModal visible={modalVisible} onClose={() => setModalVisible(false)} editing={editing} />
      </SafeAreaView>
    </>
  );
}
