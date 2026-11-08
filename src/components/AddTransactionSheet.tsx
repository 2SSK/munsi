import React from 'react';
import { View, Text, Modal, Pressable, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { contentColumnStyle } from '@/shared/components/layout/ContentColumn';

interface AddTransactionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

/**
 * Generic bottom sheet: card surface, grab handle, title + close, and a body
 * padded clear of the bottom safe area (Android is edge-to-edge). Capped at
 * 92% of the screen; the body scrolls so the bottom actions (Save, Delete)
 * stay reachable on short phones.
 */
export function AddTransactionSheet({ isOpen, onClose, title, children }: AddTransactionSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end"
      >
        <Pressable
          className="absolute inset-0 bg-overlay"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />

        <View
          className="bg-card rounded-t-3xl md:rounded-3xl overflow-hidden border-t border-border md:border max-h-[92%]"
          style={contentColumnStyle}
        >
          {/* Grab handle */}
          <View className="items-center pt-2.5">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>

          {/* Header */}
          <View className="flex-row items-center justify-between px-5 pt-3 pb-4">
            <Text className="text-[17px] font-sans-semibold text-foreground" numberOfLines={1}>
              {title || 'Add Transaction'}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              className="w-8 h-8 rounded-full bg-secondary items-center justify-center active:opacity-60"
            >
              <Icon as={X} size={16} className="text-muted-foreground" />
            </Pressable>
          </View>

          {/* Content */}
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
