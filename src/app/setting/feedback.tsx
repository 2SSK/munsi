import { useState } from "react";
import type { ReactNode } from "react";
import { View, ScrollView, Text, TextInput, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Star, MessageSquare, Bug, Lightbulb, Check, ChevronLeft } from "lucide-react-native";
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

function ScreenHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View className={cn("px-3 h-14 flex-row items-center gap-1 bg-background", CONTENT_COLUMN_CLASS)}>
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.6}
        className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Icon as={ChevronLeft} size={22} className="text-foreground" />
      </TouchableOpacity>
      <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

function MicroLabel({ children }: { children: ReactNode }) {
  return (
    <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {children}
    </Text>
  );
}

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
      <ScreenHeader title="Feedback" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="gap-2">
          <MicroLabel>Rating</MicroLabel>
          <View className="bg-card rounded-2xl border border-border px-4 py-5 items-center gap-3">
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
        </View>

        <View className="gap-2">
          <MicroLabel>Type</MicroLabel>
          <View className="bg-card rounded-2xl border border-border overflow-hidden">
            {feedbackTypes.map(({ id, icon, label }, index) => {
              const isActive = feedbackType === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => setFeedbackType(id)}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  className={cn(
                    "w-full px-4 py-3.5 flex-row items-center gap-3",
                    index > 0 && "border-t border-border",
                  )}
                >
                  <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                    <Icon as={icon} size={18} className="text-secondary-foreground" />
                  </View>
                  <Text className="flex-1 text-[15px] font-medium text-foreground">{label}</Text>
                  {isActive ? <Icon as={Check} size={18} className="text-primary" /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <MicroLabel>Message</MicroLabel>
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
