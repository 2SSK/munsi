import React from "react";
import { View, Text, TouchableOpacity, Modal, Pressable, ScrollView } from "react-native";
import { X } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function BottomSheet({ isOpen, onClose, title, children }: BottomSheetProps) {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/60">
        <Pressable className="flex-1" onPress={onClose} />
      </View>

      <View className="absolute bottom-0 left-0 right-0 bg-card rounded-t-3xl overflow-hidden max-h-[90%]">
        {/* Handle */}
        <View className="items-center pt-3 pb-1">
          <View className="w-10 h-1 bg-muted-foreground/30 rounded-full" />
        </View>

        {/* Header */}
        {title && (
          <View className="flex-row items-center justify-between px-5 py-3 border-b border-border">
            <Text className="text-lg font-semibold text-foreground">{title}</Text>
            <TouchableOpacity onPress={onClose} className="p-2 -m-2" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Icon as={X} size={20} className="text-muted-foreground" />
            </TouchableOpacity>
          </View>
        )}

        {/* Content */}
        <ScrollView className="max-h-[80vh]" showsVerticalScrollIndicator={false}>
          <View className="pb-8">{children}</View>
        </ScrollView>
      </View>
    </Modal>
  );
}
