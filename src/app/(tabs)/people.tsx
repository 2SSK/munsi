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
import { Icon } from "@/components/ui/icon";
import { useCurrency } from "@/features/settings";
import { cn } from "@/lib/utils";
import { usePeopleStore, useFilteredPeople } from "@/features/people";

export default function PeopleScreen() {
  const router = useRouter();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonNote, setNewPersonNote] = useState("");
  const [newPersonInterestRate, setNewPersonInterestRate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchPeople = usePeopleStore((state) => state.fetchPeople);
  const createPerson = usePeopleStore((state) => state.createPerson);
  const isLoadingPeople = usePeopleStore((state) => state.isLoadingPeople);
  const error = usePeopleStore((state) => state.error);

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
    createPerson({ name, note: newPersonNote.trim() || undefined, interestRate })
      .then(() => {
        setShowAddSheet(false);
        setNewPersonName("");
        setNewPersonNote("");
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
  }, [createPerson, newPersonName, newPersonInterestRate, newPersonNote]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* Header with Search */}
      <View
        className={cn(
          "px-5 py-4 bg-background border-b border-border/50 sticky top-0 z-10",
          CONTENT_COLUMN_CLASS
        )}
      >
        <View className="relative">
          <View className="absolute left-3 top-3 z-10">
            <Icon as={Search} size={18} className="text-muted-foreground" />
          </View>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search people..."
            placeholderTextColor="#94a3b8"
            className="w-full bg-secondary text-foreground rounded-xl pl-10 pr-4 py-3 border-0 font-medium"
          />
        </View>
      </View>

      <ScrollView
        className={cn("flex-1 px-5", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="py-4 pb-24"
      >
        {isLoadingPeople && filteredPeople.length === 0 ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator color="#94a3b8" />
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
          <View className="gap-3">
            {filteredPeople.map((person) => (
              <TouchableOpacity
                key={person.id}
                onPress={() => router.push(`/people/${person.id}`)}
                activeOpacity={0.7}
                className="w-full bg-card rounded-xl p-4 border border-border/50 flex-row items-center gap-4"
              >
                {/* Avatar */}
                <View className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
                  <Icon as={User} size={20} className="text-muted-foreground" />
                </View>

                {/* Info */}
                <View className="flex-1">
                  <Text
                    className="font-semibold text-foreground text-base"
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  <Text className="text-sm text-muted-foreground mt-0.5">
                    {person.transactionCount} transactions
                    {person.interestRate
                      ? ` · ${person.interestRate}%/mo`
                      : ""}
                  </Text>
                </View>

                {/* Balance */}
                <View className="items-end">
                  <Text
                    className={cn(
                      "font-semibold text-sm",
                      person.balance > 0
                        ? "text-green-500"
                        : person.balance < 0
                          ? "text-red-500"
                          : "text-muted-foreground",
                    )}
                  >
                    {person.balance > 0
                      ? "They owe"
                      : person.balance < 0
                        ? "You owe"
                        : "Settled"}
                  </Text>
                  {person.balance !== 0 && (
                    <Text
                      className={cn(
                        "text-sm font-medium mt-0.5 tabular-nums",
                        person.balance > 0 ? "text-green-500" : "text-red-500",
                      )}
                    >
                      {formatCurrency(person.balance)}
                    </Text>
                  )}
                </View>

                <Icon
                  as={ChevronRight}
                  size={18}
                  className="text-muted-foreground ml-1"
                />
              </TouchableOpacity>
            ))}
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
      <TouchableOpacity
        onPress={() => setShowAddSheet(true)}
        activeOpacity={0.8}
        className="absolute bottom-24 right-5 w-14 h-14 bg-primary rounded-full items-center justify-center z-50"
        style={{
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 4.65,
          elevation: 8,
        }}
      >
        <Icon as={Plus} size={24} className="text-primary-foreground" />
      </TouchableOpacity>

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
              placeholderTextColor="#94a3b8"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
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
              placeholderTextColor="#94a3b8"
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
              placeholderTextColor="#94a3b8"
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