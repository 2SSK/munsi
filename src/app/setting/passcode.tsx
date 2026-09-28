import { View, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Lock, Fingerprint, Eye } from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsToggle,
  SettingsButton,
} from "@/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

export default function PasscodeScreen() {
  const [passcodeEnabled, setPasscodeEnabled] = useState(false);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Passcode & Security" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
        {/* Passcode Toggle */}
        <SettingsSection title="Passcode Lock" icon={Lock}>
          <SettingsToggle
            title="Enable Passcode"
            description="Require passcode to open app"
            value={passcodeEnabled}
            onValueChange={setPasscodeEnabled}
          />

          {passcodeEnabled && (
            <View className="px-4 pb-4">
              <SettingsButton
                title="Change Passcode"
                variant="secondary"
                onPress={() => console.log("Change passcode")}
              />
            </View>
          )}
        </SettingsSection>

        {/* Biometrics */}
        <SettingsSection title="Biometric Authentication" icon={Fingerprint}>
          <SettingsToggle
            title="Use Fingerprint / Face ID"
            description="Unlock with biometrics"
            value={biometricsEnabled}
            onValueChange={setBiometricsEnabled}
            disabled={!passcodeEnabled}
          />
        </SettingsSection>

        {/* Auto-Lock */}
        <SettingsSection title="Auto-Lock" icon={Eye}>
          <View className="px-4 py-3 flex-row items-center justify-between">
            <Text className="text-sm text-muted-foreground">Lock app after</Text>
            <Text className="font-medium text-card-foreground">1 minute</Text>
          </View>
        </SettingsSection>
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}
