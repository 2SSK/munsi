import { useCallback } from "react";
import { ActionSheetIOS, Alert, Image, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Paperclip, Plus } from "lucide-react-native";

import { Icon } from "@/components/ui/icon";
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation();
  const handleAdd = useCallback(() => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [
            t("common.cancel"),
            t("transactionForm.attachment.choosePhoto"),
            t("transactionForm.attachment.takePhoto"),
          ],
          cancelButtonIndex: 0,
        },
        (index) => {
          if (index === 1) onPickImage();
          if (index === 2) onTakePhoto();
        },
      );
      return;
    }
    Alert.alert(t("transactionForm.attachment.attachTitle"), undefined, [
      { text: t("transactionForm.attachment.choosePhoto"), onPress: onPickImage },
      { text: t("transactionForm.attachment.takePhoto"), onPress: onTakePhoto },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  }, [onPickImage, onTakePhoto, t]);

  const canAdd = attachments.length < max;

  return (
    <View className="flex-row items-center gap-3 px-4 py-3 border-t border-border">
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={Paperclip} size={18} className="text-secondary-foreground" />
      </View>
      {attachments.length === 0 ? (
        <Pressable onPress={handleAdd} className="flex-1" accessibilityRole="button">
          <Text className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t("transactionForm.attachment.receipt")}
          </Text>
          <Text className="text-[15px] mt-0.5 text-muted-foreground">
            {t("transactionForm.attachment.attachPhoto")}
          </Text>
        </Pressable>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1" contentContainerClassName="gap-2 items-center">
          {attachments.map((uri) => (
            <Pressable
              key={uri}
              onPress={() => onPreview(uri)}
              onLongPress={() => onRemove(uri)}
              accessibilityRole="imagebutton"
              accessibilityHint={t("transactionForm.attachment.removeHint")}
              className="w-10 h-10 rounded-lg overflow-hidden border border-border"
            >
              <Image source={{ uri }} className="w-full h-full" resizeMode="cover" />
            </Pressable>
          ))}
          {canAdd ? (
            <Pressable
              onPress={handleAdd}
              accessibilityRole="button"
              accessibilityLabel={t("transactionForm.attachment.addA11y")}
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
