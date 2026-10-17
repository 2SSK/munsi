import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Fingerprint, KeyRound, Lock, Timer } from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsRow,
  SettingsToggle,
} from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

export default function PasscodeScreen() {
  const insets = useSafeAreaInsets();
  const [passcodeEnabled, setPasscodeEnabled] = useState(false);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Passcode & Security" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title="Passcode lock">
          <SettingsToggle
            icon={Lock}
            title="Enable passcode"
            description="Require passcode to open app"
            value={passcodeEnabled}
            onValueChange={setPasscodeEnabled}
            isLast={!passcodeEnabled}
          />
          {passcodeEnabled ? (
            <SettingsRow
              icon={KeyRound}
              title="Change passcode"
              onPress={() => console.log("Change passcode")}
              isLast
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title="Biometrics">
          <SettingsToggle
            icon={Fingerprint}
            title="Fingerprint / Face ID"
            description="Unlock with biometrics"
            value={biometricsEnabled}
            onValueChange={setBiometricsEnabled}
            disabled={!passcodeEnabled}
            isLast
          />
        </SettingsSection>

        <SettingsSection title="Auto-lock">
          <SettingsRow
            icon={Timer}
            title="Lock app after"
            isLast
            rightElement={<Text className="font-mono text-[13px] text-muted-foreground">1 min</Text>}
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
