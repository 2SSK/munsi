import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyRound, Lock, Timer } from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsRow,
  SettingsToggle,
} from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { CreatePasscode, VerifyPasscode, passcodeService } from "@/features/security";

/**
 * - `create`: turn the passcode on (pick + confirm).
 * - `verify-change` → `change-new`: enter the current code, then a new one.
 * - `verify-disable`: enter the current code to turn it off.
 *
 * Biometric unlock is not offered: expo-local-authentication isn't installed.
 */
type Flow = "list" | "create" | "verify-change" | "change-new" | "verify-disable";

export default function PasscodeScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [flow, setFlow] = useState<Flow>("list");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    passcodeService
      .isPasscodeEnabled()
      .then((value) => {
        if (alive) setEnabled(value);
      })
      .catch((err) => {
        console.error("[Passcode] Read setting failed:", err);
        if (alive) setEnabled(false);
      });
    const unsubscribe = passcodeService.subscribe(setEnabled);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const cancel = useCallback(() => setFlow("list"), []);

  const save = useCallback(
    async (code: string) => {
      setSaving(true);
      try {
        await passcodeService.setPasscode(code);
        setFlow("list");
      } catch (err) {
        console.error("[Passcode] Save passcode failed:", err);
        Alert.alert(
          t("passcode.saveFailed"),
          err instanceof Error ? err.message : t("common.pleaseTryAgain"),
        );
      } finally {
        setSaving(false);
      }
    },
    [t],
  );

  const disable = useCallback(async () => {
    try {
      await passcodeService.clearPasscode();
    } catch (err) {
      console.error("[Passcode] Clear passcode failed:", err);
      Alert.alert(t("common.error"), t("common.pleaseTryAgain"));
    } finally {
      setFlow("list");
    }
  }, [t]);

  const cancelButton = (
    <Pressable
      onPress={cancel}
      disabled={saving}
      accessibilityRole="button"
      className="bg-secondary rounded-full h-12 items-center justify-center active:opacity-60"
    >
      <Text className="text-[15px] font-sans-semibold text-foreground">{t("passcode.cancel")}</Text>
    </Pressable>
  );

  const renderFlow = () => {
    switch (flow) {
      case "create":
        return <CreatePasscode title={t("passcode.setTitle")} onCreated={save} busy={saving} footer={cancelButton} />;
      case "change-new":
        return <CreatePasscode title={t("passcode.newTitle")} onCreated={save} busy={saving} footer={cancelButton} />;
      case "verify-change":
        return (
          <VerifyPasscode
            title={t("passcode.currentTitle")}
            body={t("passcode.currentBody")}
            onVerified={() => setFlow("change-new")}
            footer={cancelButton}
          />
        );
      case "verify-disable":
        return (
          <VerifyPasscode
            title={t("passcode.disable")}
            body={t("passcode.currentBody")}
            onVerified={() => void disable()}
            footer={cancelButton}
          />
        );
      default:
        return null;
    }
  };

  if (flow !== "list") {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <SettingsHeader title={t("settings.passcode.title")} className={CONTENT_COLUMN_CLASS} />
        {/* key: a fresh entry state for every step */}
        <View key={flow} className={cn("flex-1", CONTENT_COLUMN_CLASS)}>
          {renderFlow()}
        </View>
      </SafeAreaView>
    );
  }

  const isOn = enabled === true;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.passcode.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View className="gap-2">
          <SettingsSection title={t("settings.passcode.passcodeLock")}>
            <SettingsToggle
              icon={Lock}
              title={t("settings.passcode.enablePasscode")}
              description={t("settings.passcode.enablePasscodeDescription")}
              value={isOn}
              onValueChange={(next) => setFlow(next ? "create" : "verify-disable")}
              disabled={enabled === null}
              isLast={!isOn}
            />
            {isOn ? (
              <SettingsRow
                icon={KeyRound}
                title={t("settings.passcode.changePasscode")}
                onPress={() => setFlow("verify-change")}
                isLast
              />
            ) : null}
          </SettingsSection>
          <Text className="font-sans px-1 text-[12px] text-muted-foreground">{t("passcode.storageNote")}</Text>
        </View>

        {isOn ? (
          <SettingsSection title={t("settings.passcode.autoLock")}>
            <SettingsRow
              icon={Timer}
              title={t("settings.passcode.lockAfter")}
              isLast
              rightElement={
                <Text className="font-mono text-[13px] text-muted-foreground">
                  {t("settings.passcode.lockAfterValue")}
                </Text>
              }
            />
          </SettingsSection>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
