import { View, ScrollView, Text, TextInput, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Star, MessageSquare, Bug, Lightbulb, Send } from "lucide-react-native";
import { SettingsHeader, SettingsSection, SettingsButton } from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

type FeedbackType = "general" | "bug" | "suggestion";

const feedbackTypes: { id: FeedbackType; icon: typeof MessageSquare; label: string }[] = [
  { id: "general", icon: MessageSquare, label: "General" },
  { id: "bug", icon: Bug, label: "Bug Report" },
  { id: "suggestion", icon: Lightbulb, label: "Suggestion" },
];

export default function FeedbackScreen() {
  const [rating, setRating] = useState(0);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("general");
  const [message, setMessage] = useState("");

  const handleSubmit = () => {
    console.log("Submit feedback:", { rating, feedbackType, message });
    // Handle submission
  };

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Feedback" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
        {/* Rating */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden p-4 items-center">
          <Text className="font-medium text-card-foreground mb-3">
            How would you rate this app?
          </Text>
          {/* Stars are 32pt with no padding, so `md:p-3` grows the touch target
              to 56pt on tablet without moving the stars apart on phones. */}
          <View className="flex-row gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                activeOpacity={0.7}
                className="md:p-3"
              >
                <Icon
                  as={Star}
                  size={32}
                  className={cn(
                    star <= rating
                      ? "text-yellow-500 fill-yellow-500"
                      : "text-muted-foreground"
                  )}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Feedback Type */}
        <SettingsSection title="Feedback Type">
          <View className="p-4">
            <View className="flex-row gap-2">
              {feedbackTypes.map(({ id, icon: IconComponent, label }) => {
                const isActive = feedbackType === id;
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => setFeedbackType(id)}
                    activeOpacity={0.7}
                    className={cn(
                      "flex-1 items-center gap-2 p-3 rounded-xl",
                      isActive
                        ? "bg-primary"
                        : "bg-secondary"
                    )}
                  >
                    <Icon
                      as={IconComponent}
                      size={20}
                      className={isActive ? "text-primary-foreground" : "text-foreground"}
                    />
                    <Text
                      className={cn(
                        "text-xs font-medium",
                        isActive ? "text-primary-foreground" : "text-foreground"
                      )}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </SettingsSection>

        {/* Message */}
        <SettingsSection title="Your Message">
          <View className="p-4">
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Tell us what you think..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="w-full h-32 p-3 rounded-xl bg-secondary text-card-foreground border-0"
              style={{ fontFamily: "SpaceMono" }}
            />
          </View>
        </SettingsSection>

        {/* Submit Button */}
        <SettingsButton
          title="Submit Feedback"
          icon={Send}
          onPress={handleSubmit}
        />
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}
