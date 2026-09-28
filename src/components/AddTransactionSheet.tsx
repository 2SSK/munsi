import React from 'react';
import { View, Text, Modal, Pressable, Platform, KeyboardAvoidingView } from 'react-native';
import { BlurView } from 'expo-blur';
import { X } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { contentColumnStyle } from '@/components/layout/ContentColumn';

interface AddTransactionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function AddTransactionSheet({ isOpen, onClose, title, children }: AddTransactionSheetProps) {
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
        <Pressable className="absolute inset-0 bg-black/50" onPress={onClose} />
        
        <View
          className="bg-background rounded-t-3xl md:rounded-3xl overflow-hidden border-t border-border md:border"
          style={contentColumnStyle}
        >
            {/* Header */}
            <View className="flex-row items-center justify-between px-5 py-4 border-b border-border/50">
              <Text className="text-lg font-semibold text-foreground">{title || 'Add Transaction'}</Text>
              <Pressable onPress={onClose} className="p-2 -mr-2 active:opacity-50 md:p-3">
                <Icon as={X} size={24} className="text-muted-foreground" />
              </Pressable>
            </View>

            {/* Content */}
            <View className="pb-8">
              {children}
            </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
