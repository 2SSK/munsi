import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, TouchableOpacity, Modal } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Search } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils';
import { getColors } from '@/shared/theme';
import { DURATION, EASE_OUT_WORKLET } from '@/shared/theme/motion';
import { useTheme } from '@/providers';
import type { Category } from '../types';

interface Props {
  visible?: boolean;
  onClose?: () => void;
  categories: Category[];
  onSelect: (c: Category) => void;
}

export function CategoryPickerModal({ visible = true, onClose, categories, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const [q, setQ] = useState('');
  const filtered = categories.filter(c => c.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => onClose?.()}
    >
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={() => onClose?.()}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          entering={SlideInDown.duration(DURATION.normal).easing(EASE_OUT_WORKLET)}
          className="bg-card rounded-t-3xl border-t border-border h-[70%]"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>
          <Text className="px-5 pt-1 pb-3 text-[17px] font-semibold text-foreground">
            Select category
          </Text>

          <View className="px-5 pb-3">
            <View className="relative">
              <View className="absolute left-3 top-3.5 z-10">
                <Icon as={Search} size={16} className="text-muted-foreground" />
              </View>
              <TextInput
                placeholder="Search"
                placeholderClassName="text-muted-foreground"
                value={q}
                onChangeText={setQ}
                className="bg-secondary rounded-xl h-11 pl-9 pr-4 text-[15px] text-foreground"
              />
            </View>
          </View>

          <View className="flex-1 px-5">
            <View className="flex-1 bg-card rounded-2xl border border-border overflow-hidden">
              <FlashList
                data={filtered}
                renderItem={({ item, index }) => (
                  <TouchableOpacity
                    onPress={() => { onSelect(item); onClose?.(); }}
                    activeOpacity={0.6}
                    className={cn('px-4 py-3.5', index > 0 && 'border-t border-border')}
                  >
                    <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                )}
                // @ts-expect-error
                estimatedItemSize={48}
                keyExtractor={(i) => i.id}
                keyboardShouldPersistTaps="handled"
              />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default CategoryPickerModal;
