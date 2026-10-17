import { useCallback } from "react";
import { ActionSheetIOS, Alert, Image, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Paperclip, Plus } from "lucide-react-native";

import { Icon } from "@/components/ui/icon";

interface AttachmentRowProps {
  attachments: string[];
  max: number;
  onPickImage: () => Promise<void>;
  onTakePhoto: () => Promise<void>;
  onRemove: (uri: string) => void;
  onPreview: (uri: string) => void;
}

/**
 * Attachments as one row of the details card: inline thumbnails plus an add
 * tile. Tap a thumbnail to preview, long-press to remove.
 */
export function AttachmentRow({
  attachments,
  max,
  onPickImage,
  onTakePhoto,
  onRemove,
  onPreview,
}: AttachmentRowProps) {
  const handleAdd = useCallback(() => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ["Cancel", "Choose photo", "Take photo"], cancelButtonIndex: 0 },
        (index) => {
          if (index === 1) onPickImage();
          if (index === 2) onTakePhoto();
        },
      );
      return;
    }
    Alert.alert("Attach a receipt", undefined, [
      { text: "Choose photo", onPress: onPickImage },
      { text: "Take photo", onPress: onTakePhoto },
      { text: "Cancel", style: "cancel" },
    ]);
  }, [onPickImage, onTakePhoto]);

  const canAdd = attachments.length < max;

  return (
    <View className="flex-row items-center gap-3 px-4 py-3 border-t border-border">
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={Paperclip} size={18} className="text-secondary-foreground" />
      </View>
      {attachments.length === 0 ? (
        <Pressable onPress={handleAdd} className="flex-1" accessibilityRole="button">
          <Text className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Receipt
          </Text>
          <Text className="text-[15px] mt-0.5 text-muted-foreground">Attach a photo</Text>
        </Pressable>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1" contentContainerClassName="gap-2 items-center">
          {attachments.map((uri) => (
            <Pressable
              key={uri}
              onPress={() => onPreview(uri)}
              onLongPress={() => onRemove(uri)}
              accessibilityRole="imagebutton"
              accessibilityHint="Long-press to remove"
              className="w-10 h-10 rounded-lg overflow-hidden border border-border"
            >
              <Image source={{ uri }} className="w-full h-full" resizeMode="cover" />
            </Pressable>
          ))}
          {canAdd ? (
            <Pressable
              onPress={handleAdd}
              accessibilityRole="button"
              accessibilityLabel="Add attachment"
              className="w-10 h-10 rounded-lg bg-secondary items-center justify-center"
            >
              <Icon as={Plus} size={16} className="text-muted-foreground" />
            </Pressable>
          ) : null}
        </ScrollView>
      )}
      <Text className="font-mono text-[12px] tabular-nums text-muted-foreground">
        {attachments.length}/{max}
      </Text>
    </View>
  );
}
