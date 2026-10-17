import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, TouchableOpacity, Modal } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { getColors } from '@/shared/theme';
import { DURATION, EASE_OUT_WORKLET } from '@/shared/theme/motion';
import { useTheme } from '@/providers';
import useCategories from '../hooks/useCategories';
import { Category } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: Category | null;
}

/**
 * Bottom sheet for creating / editing a category: dimmed backdrop (tap to
 * close), panel slides up on the shared curve and respects the bottom inset.
 */
export function CategoryEditorModal({ visible, onClose, editing }: Props) {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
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

  const parentName = categories.find((c) => c.id === parentId)?.name ?? 'None';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          entering={SlideInDown.duration(DURATION.normal).easing(EASE_OUT_WORKLET)}
          className="bg-card rounded-t-3xl border-t border-border"
          style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>
          <Text className="px-5 pt-1 pb-3 text-[17px] font-semibold text-foreground">
            {editing ? 'Edit category' : 'New category'}
          </Text>

          <View className="px-5 gap-5">
            <View className="gap-2">
              <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Name
              </Text>
              <TextInput
                accessibilityLabel="category-name"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Groceries"
                placeholderClassName="text-muted-foreground"
                className="bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
              />
            </View>

            <View className="gap-2">
              <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Parent (optional)
              </Text>
              <View className="bg-secondary rounded-xl h-11 px-4 flex-row items-center">
                <Text className="flex-1 text-[15px] text-foreground" numberOfLines={1}>
                  {parentName}
                </Text>
                <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
              </View>
            </View>

            <View className="flex-row gap-3 pt-1">
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.8}
                accessibilityRole="button"
                className="flex-1 bg-secondary rounded-full h-12 items-center justify-center"
              >
                <Text className="text-[15px] font-semibold text-foreground">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onSave}
                activeOpacity={0.8}
                accessibilityRole="button"
                className="flex-1 bg-primary rounded-full h-12 items-center justify-center"
              >
                <Text className="text-[15px] font-semibold text-primary-foreground">
                  {editing ? 'Save' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default CategoryEditorModal;
