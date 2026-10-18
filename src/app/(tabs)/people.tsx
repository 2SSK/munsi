import { useState, useMemo, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Plus, ChevronRight, User, Search } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddTransactionSheet } from "@/components/AddTransactionSheet";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { Button } from "@/shared/ui/button";
import { FloatingButton } from "@/shared/ui/floating-button";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Icon } from "@/shared/ui/icon";
import { useCurrency } from "@/features/settings";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";
import { usePeopleStore, useFilteredPeople } from "@/features/people";

export default function PeopleScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const tabBarHeight = useBottomTabBarHeight();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonNote, setNewPersonNote] = useState("");
  const [newPersonPhone, setNewPersonPhone] = useState("");
  const [newPersonInterestRate, setNewPersonInterestRate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchPeople = usePeopleStore((state) => state.fetchPeople);
  const createPerson = usePeopleStore((state) => state.createPerson);
  const isLoadingPeople = usePeopleStore((state) => state.isLoadingPeople);
  const error = usePeopleStore((state) => state.error);
  // Net per person from the ledger (positive = they owe you); people.balance
  // is not trusted (the live trigger leaves it at 0 until migration 014).
  const netByPerson = usePeopleStore((state) => state.netByPerson);

  // Explicit colours: NativeWind's scheme can disagree with the app theme
  // (ROADMAP "Theme: two sources of truth"), which left typed text unreadable.
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const inputColors = useMemo(
    () => ({
      style: { color: colors.foreground },
      placeholderTextColor: colors["muted-foreground"],
      cursorColor: colors.primary,
      selectionColor: colors.primary,
    }),
    [colors]
  );

  const { format } = useCurrency();

  const formatCurrency = (value: number) => format(Math.abs(value));

  useEffect(() => {
    fetchPeople();
  }, [fetchPeople]);

  // Filter people based on search (store-backed)
  const filteredPeople = useFilteredPeople(
    { query: searchQuery },
    "name"
  );

  const handleAddPerson = useCallback(() => {
    const name = newPersonName.trim();
    if (!name) {
      Alert.alert(t("people.nameRequiredTitle"), t("people.nameRequiredBody"));
      return;
    }

    // Parse optional monthly interest rate (0-100), ignore empty
    let interestRate: number | undefined;
    if (newPersonInterestRate.trim()) {
      const parsed = Number(newPersonInterestRate.trim());
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        Alert.alert(t("people.invalidRateTitle"), t("people.invalidRateBody"));
        return;
      }
      interestRate = parsed;
    }

    setIsSaving(true);
    createPerson({
      name,
      note: newPersonNote.trim() || undefined,
      phone: newPersonPhone.trim() || undefined,
      interestRate,
    })
      .then((result) => {
        if (result.phoneNotSaved) {
          Alert.alert(t("people.phoneNotSavedTitle"), t("people.phoneNotSavedBody"));
        }
        setShowAddSheet(false);
        setNewPersonName("");
        setNewPersonNote("");
        setNewPersonPhone("");
        setNewPersonInterestRate("");
      })
      .catch((error) => {
        console.error("[People] Add person failed:", error);
        Alert.alert(
          t("common.error"),
          error instanceof Error ? error.message : t("people.addFailed")
        );
      })
      .finally(() => setIsSaving(false));
  }, [createPerson, newPersonName, newPersonInterestRate, newPersonNote, newPersonPhone, t]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* Header with Search */}
      <View
        className={cn(
          "px-5 pt-3 pb-4 bg-background sticky top-0 z-10",
          CONTENT_COLUMN_CLASS
        )}
      >
        <Text className="text-[28px] font-sans-semibold tracking-tight text-foreground mb-3">
          {t("people.title")}
        </Text>
        <View className="relative">
          <View className="absolute left-3 top-3 z-10">
            <Icon as={Search} size={16} className="text-muted-foreground" />
          </View>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t("people.searchPlaceholder")}
            placeholderClassName="text-muted-foreground"
            {...inputColors}
            className="font-sans w-full bg-secondary text-foreground rounded-xl pl-9 pr-4 h-10 text-[15px] border-0"
          />
        </View>
      </View>

      <ScrollView
        className={cn("flex-1 px-5", CONTENT_COLUMN_CLASS)}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 88 }}
      >
        {isLoadingPeople && filteredPeople.length === 0 ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator className="text-muted-foreground" />
          </View>
        ) : error && filteredPeople.length === 0 ? (
          <View className="items-center justify-center py-20 px-5">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={User} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-sans-medium text-foreground mb-1">
              {t("people.loadFailed")}
            </Text>
            <Text className="font-sans text-sm text-muted-foreground text-center px-10 mb-4">
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => fetchPeople()}
              activeOpacity={0.8}
              className="px-4 py-2 md:min-h-11 md:justify-center bg-primary rounded-full"
            >
              <Text className="text-sm font-sans-medium text-primary-foreground">
                {t("common.tryAgain")}
              </Text>
            </TouchableOpacity>
          </View>
        ) : filteredPeople.length > 0 ? (
          <View className="bg-card rounded-2xl border border-border overflow-hidden">
            {filteredPeople.map((person, index) => {
              const net = netByPerson[person.id] ?? 0;
              return (
              <TouchableOpacity
                key={person.id}
                onPress={() => router.push(`/people/${person.id}`)}
                activeOpacity={0.6}
                className={cn(
                  "w-full px-4 py-3.5 flex-row items-center gap-3",
                  index > 0 && "border-t border-border",
                )}
              >
                {/* Avatar: initial, not a stock glyph */}
                <View className="w-10 h-10 rounded-full bg-secondary items-center justify-center">
                  <Text className="text-[15px] font-sans-semibold text-secondary-foreground">
                    {person.name.trim().charAt(0).toUpperCase()}
                  </Text>
                </View>

                {/* Info */}
                <View className="flex-1">
                  <Text
                    className="text-[15px] font-sans-medium text-foreground"
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  <Text className="font-sans text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
                    {t("people.transactionCount", { count: person.transactionCount })}
                    {person.interestRate
                      ? ` · ${t("people.ratePerMonth", { rate: person.interestRate })}`
                      : ""}
                  </Text>
                </View>

                {/* Balance: amount carries the colour, the label stays quiet */}
                <View className="items-end">
                  {net !== 0 ? (
                    <Text
                      className={cn(
                        "font-mono text-[14px] tabular-nums",
                        net > 0 ? "text-success" : "text-expense",
                      )}
                    >
                      {formatCurrency(net)}
                    </Text>
                  ) : null}
                  <Text className="font-sans text-[12px] text-muted-foreground mt-0.5">
                    {net > 0
                      ? t("people.owesYou")
                      : net < 0
                        ? t("people.youOwe")
                        : t("people.settled")}
                  </Text>
                </View>

                <Icon
                  as={ChevronRight}
                  size={16}
                  className="text-muted-foreground"
                />
              </TouchableOpacity>
              );
            })}
          </View>
        ) : searchQuery ? (
          <View className="items-center justify-center py-20">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={Search} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-sans-medium text-foreground mb-1">{t("common.noResults")}</Text>
            <Text className="font-sans text-sm text-muted-foreground text-center">
              {t("people.nothingMatches", { query: searchQuery })}
            </Text>
          </View>
        ) : (
          <View className="items-center justify-center py-20">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={User} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-sans-medium text-foreground mb-1">
              {t("people.emptyTitle")}
            </Text>
            <Text className="font-sans text-sm text-muted-foreground text-center px-10">
              {t("people.emptyBody")}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        accessibilityLabel={t("people.addPerson")}
        className="z-50"
      />

      {/* Add Person Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title={t("people.addPerson")}
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("common.name")}
            </Text>
            <TextInput
              value={newPersonName}
              onChangeText={setNewPersonName}
              placeholder={t("people.form.namePlaceholder")}
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-sans-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("people.form.phone")}
            </Text>
            <TextInput
              value={newPersonPhone}
              onChangeText={setNewPersonPhone}
              placeholder={t("people.form.phonePlaceholder")}
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-mono"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("people.form.note")}
            </Text>
            <TextInput
              value={newPersonNote}
              onChangeText={setNewPersonNote}
              placeholder={t("people.form.notePlaceholder")}
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-sans-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-sans-medium">
              {t("people.form.rate")}
            </Text>
            <TextInput
              value={newPersonInterestRate}
              onChangeText={setNewPersonInterestRate}
              placeholder={t("people.form.ratePlaceholder")}
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              keyboardType="decimal-pad"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-sans-medium"
            />
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddPerson} disabled={isSaving}>
              <Text className="text-primary-foreground font-sans-medium">
                {isSaving ? t("common.adding") : t("people.addPerson")}
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}