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
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { Button } from "@/components/ui/button";
import { FloatingButton } from "@/shared/ui/floating-button";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Icon } from "@/components/ui/icon";
import { useCurrency } from "@/features/settings";
import { cn } from "@/lib/utils";
import { getColors } from "@/shared/theme";
import { useTheme } from "@/providers";
import {
  usePeopleStore,
  useFilteredPeople,
  PHONE_NOT_SAVED_MESSAGE,
} from "@/features/people";

export default function PeopleScreen() {
  const router = useRouter();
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
      Alert.alert("Name required", "Enter a name to add a person.");
      return;
    }

    // Parse optional monthly interest rate (0-100), ignore empty
    let interestRate: number | undefined;
    if (newPersonInterestRate.trim()) {
      const parsed = Number(newPersonInterestRate.trim());
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        Alert.alert(
          "Invalid interest rate",
          "Enter a rate between 0 and 100."
        );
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
          Alert.alert("Phone not saved", PHONE_NOT_SAVED_MESSAGE);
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
          "Error",
          error instanceof Error ? error.message : "Failed to add person"
        );
      })
      .finally(() => setIsSaving(false));
  }, [createPerson, newPersonName, newPersonInterestRate, newPersonNote, newPersonPhone]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* Header with Search */}
      <View
        className={cn(
          "px-5 pt-3 pb-4 bg-background sticky top-0 z-10",
          CONTENT_COLUMN_CLASS
        )}
      >
        <Text className="text-[28px] font-semibold tracking-tight text-foreground mb-3">
          People
        </Text>
        <View className="relative">
          <View className="absolute left-3 top-3 z-10">
            <Icon as={Search} size={16} className="text-muted-foreground" />
          </View>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search people..."
            placeholderClassName="text-muted-foreground"
            {...inputColors}
            className="w-full bg-secondary text-foreground rounded-xl pl-9 pr-4 h-10 text-[15px] border-0"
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
            <Text className="font-medium text-foreground mb-1">
              Couldn't load people
            </Text>
            <Text className="text-sm text-muted-foreground text-center px-10 mb-4">
              {error}
            </Text>
            <TouchableOpacity
              onPress={() => fetchPeople()}
              activeOpacity={0.8}
              className="px-4 py-2 bg-primary rounded-full"
            >
              <Text className="text-sm font-medium text-primary-foreground">
                Try again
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
                  <Text className="text-[15px] font-semibold text-secondary-foreground">
                    {person.name.trim().charAt(0).toUpperCase()}
                  </Text>
                </View>

                {/* Info */}
                <View className="flex-1">
                  <Text
                    className="text-[15px] font-medium text-foreground"
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
                    {person.transactionCount} transactions
                    {person.interestRate
                      ? ` · ${person.interestRate}%/mo`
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
                  <Text className="text-[12px] text-muted-foreground mt-0.5">
                    {net > 0 ? "owes you" : net < 0 ? "you owe" : "settled"}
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
            <Text className="font-medium text-foreground mb-1">No results</Text>
            <Text className="text-sm text-muted-foreground text-center">
              No people found matching "{searchQuery}"
            </Text>
          </View>
        ) : (
          <View className="items-center justify-center py-20">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={User} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-medium text-foreground mb-1">
              No people yet
            </Text>
            <Text className="text-sm text-muted-foreground text-center px-10">
              Add people to track shared expenses and balances
            </Text>
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        accessibilityLabel="Add person"
        className="z-50"
      />

      {/* Add Person Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Person"
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Name
            </Text>
            <TextInput
              value={newPersonName}
              onChangeText={setNewPersonName}
              placeholder="Enter name"
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Phone (optional)
            </Text>
            <TextInput
              value={newPersonPhone}
              onChangeText={setNewPersonPhone}
              placeholder="e.g., +91 98765 43210"
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-mono"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Note (optional)
            </Text>
            <TextInput
              value={newPersonNote}
              onChangeText={setNewPersonNote}
              placeholder="e.g., Roommate, Friend"
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Monthly interest rate % (optional)
            </Text>
            <TextInput
              value={newPersonInterestRate}
              onChangeText={setNewPersonInterestRate}
              placeholder="e.g., 2 for 2% per month"
              placeholderClassName="text-muted-foreground"
              {...inputColors}
              keyboardType="decimal-pad"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddPerson} disabled={isSaving}>
              <Text className="text-primary-foreground font-medium">
                {isSaving ? "Adding..." : "Add Person"}
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}