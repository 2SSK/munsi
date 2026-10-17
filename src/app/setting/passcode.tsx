import { useState } from "react";
import type { ReactNode } from "react";
import { View, ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, Fingerprint, KeyRound, Lock, Timer } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Switch } from "@/components/ui/switch";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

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

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </Text>
      <View className="bg-card rounded-2xl border border-border overflow-hidden">
        {children}
      </View>
    </View>
  );
}

interface RowProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  isFirst?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  trailing?: ReactNode;
}

function Row({ icon, title, description, isFirst, disabled, onPress, trailing }: RowProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.6}
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isFirst && "border-t border-border",
        disabled && "opacity-50",
      )}
    >
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={icon} size={18} className="text-secondary-foreground" />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
            {description}
          </Text>
        ) : null}
      </View>
      {trailing}
    </TouchableOpacity>
  );
}

export default function PasscodeScreen() {
  const insets = useSafeAreaInsets();
  const [passcodeEnabled, setPasscodeEnabled] = useState(false);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Passcode & Security" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Group label="Passcode lock">
          <Row
            icon={Lock}
            title="Enable passcode"
            description="Require passcode to open app"
            isFirst
            onPress={() => setPasscodeEnabled(!passcodeEnabled)}
            trailing={
              <Switch
                checked={passcodeEnabled}
                onCheckedChange={setPasscodeEnabled}
                nativeID="toggle-passcode"
              />
            }
          />
          {passcodeEnabled ? (
            <Row
              icon={KeyRound}
              title="Change passcode"
              onPress={() => console.log("Change passcode")}
              trailing={<Icon as={ChevronRight} size={18} className="text-muted-foreground" />}
            />
          ) : null}
        </Group>

        <Group label="Biometrics">
          <Row
            icon={Fingerprint}
            title="Fingerprint / Face ID"
            description="Unlock with biometrics"
            isFirst
            disabled={!passcodeEnabled}
            onPress={() => setBiometricsEnabled(!biometricsEnabled)}
            trailing={
              <Switch
                checked={biometricsEnabled}
                onCheckedChange={setBiometricsEnabled}
                disabled={!passcodeEnabled}
                nativeID="toggle-biometrics"
              />
            }
          />
        </Group>

        <Group label="Auto-lock">
          <Row
            icon={Timer}
            title="Lock app after"
            isFirst
            trailing={<Text className="font-mono text-[13px] text-muted-foreground">1 min</Text>}
          />
        </Group>
      </ScrollView>
    </SafeAreaView>
  );
}
