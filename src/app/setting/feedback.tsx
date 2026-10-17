import { useState } from "react";
import { View, ScrollView, Text, TextInput, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Star, MessageSquare, Bug, Lightbulb, Check } from "lucide-react-native";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";

type FeedbackType = "general" | "bug" | "suggestion";

const feedbackTypes: { id: FeedbackType; icon: typeof MessageSquare; label: string }[] = [
  { id: "general", icon: MessageSquare, label: "General" },
  { id: "bug", icon: Bug, label: "Bug report" },
  { id: "suggestion", icon: Lightbulb, label: "Suggestion" },
];

export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  // Star fill is an SVG prop, not a className, so it takes the raw token.
  const starColor = getColors(isDark).warning;
  const [rating, setRating] = useState(0);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("general");
  const [message, setMessage] = useState("");

  const handleSubmit = () => {
    console.log("Submit feedback:", { rating, feedbackType, message });
    // Handle submission
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Feedback" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <SettingsSection title="Rating">
          <View className="px-4 py-5 items-center gap-3">
            <Text className="text-[15px] font-medium text-foreground">
              How would you rate Munsi?
            </Text>
            <View className="flex-row gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= rating;
                return (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setRating(star)}
                    activeOpacity={0.6}
                    className="w-11 h-11 items-center justify-center"
                    accessibilityRole="button"
                    accessibilityLabel={`${star} star${star > 1 ? "s" : ""}`}
                  >
                    <Icon
                      as={Star}
                      size={28}
                      className={filled ? "text-warning" : "text-muted-foreground"}
                      fill={filled ? starColor : "transparent"}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </SettingsSection>

        <SettingsSection title="Type">
          {feedbackTypes.map(({ id, icon, label }, index) => (
            <SettingsRow
              key={id}
              icon={icon}
              title={label}
              onPress={() => setFeedbackType(id)}
              showChevron={false}
              isLast={index === feedbackTypes.length - 1}
              rightElement={
                feedbackType === id ? (
                  <Icon as={Check} size={18} className="text-primary" />
                ) : null
              }
            />
          ))}
        </SettingsSection>

        <View className="gap-2">
          <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Message
          </Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Tell us what you think…"
            placeholderClassName="text-muted-foreground"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="w-full h-32 px-4 py-3 rounded-xl bg-secondary text-[15px] text-foreground"
          />
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          activeOpacity={0.8}
          accessibilityRole="button"
          className="bg-primary rounded-full h-12 items-center justify-center"
        >
          <Text className="text-[15px] font-semibold text-primary-foreground">Submit feedback</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
