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
import { useTranslation } from "react-i18next";

export default function PasscodeScreen() {
  const insets = useSafeAreaInsets();
  const [passcodeEnabled, setPasscodeEnabled] = useState(false);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const { t } = useTranslation();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.passcode.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.passcode.passcodeLock")}>
          <SettingsToggle
            icon={Lock}
            title={t("settings.passcode.enablePasscode")}
            description={t("settings.passcode.enablePasscodeDescription")}
            value={passcodeEnabled}
            onValueChange={setPasscodeEnabled}
            isLast={!passcodeEnabled}
          />
          {passcodeEnabled ? (
            <SettingsRow
              icon={KeyRound}
              title={t("settings.passcode.changePasscode")}
              onPress={() => console.log("Change passcode")}
              isLast
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title={t("settings.passcode.biometrics")}>
          <SettingsToggle
            icon={Fingerprint}
            title={t("settings.passcode.biometricUnlock")}
            description={t("settings.passcode.biometricUnlockDescription")}
            value={biometricsEnabled}
            onValueChange={setBiometricsEnabled}
            disabled={!passcodeEnabled}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.passcode.autoLock")}>
          <SettingsRow
            icon={Timer}
            title={t("settings.passcode.lockAfter")}
            isLast
            rightElement={<Text className="font-mono text-[13px] text-muted-foreground">{t("settings.passcode.lockAfterValue")}</Text>}
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}
