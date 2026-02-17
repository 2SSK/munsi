/**
 * FAB Component Usage Examples
 * 
 * This file demonstrates various ways to use the FAB components
 * in the Munsi React Native Expo app.
 */

import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Edit, Trash, Share, Camera, TrendingUp, TrendingDown, Repeat } from 'lucide-react-native';

import { FAB, ExtendedFAB } from '@/components/ui/fab';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';

// ============================================
// Example 1: Basic FAB (Default)
// ============================================

export function BasicFABExample() {
  const [showSheet, setShowSheet] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1">
        {/* Your screen content here */}
        <View className="p-5">
          <Text className="text-foreground">Screen Content</Text>
        </View>
      </ScrollView>

      {/* Basic FAB - Default primary variant */}
      <FAB
        icon={Plus}
        onPress={() => setShowSheet(true)}
        accessibilityLabel="Add transaction"
        accessibilityHint="Opens the add transaction form"
      />

      <AddTransactionSheet
        isOpen={showSheet}
        onClose={() => setShowSheet(false)}
        title="Add Transaction"
      >
        <View />
      </AddTransactionSheet>
    </SafeAreaView>
  );
}

// ============================================
// Example 2: FAB with Different Variants
// ============================================

export function FABVariantsExample() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          FAB Variants
        </Text>
        
        {/* Primary (Default) */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Plus}
            onPress={() => {}}
            variant="primary"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Primary (Default)</Text>
        </View>

        {/* Secondary */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Edit}
            onPress={() => {}}
            variant="secondary"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Secondary</Text>
        </View>

        {/* Success */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={TrendingUp}
            onPress={() => {}}
            variant="success"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Success</Text>
        </View>

        {/* Danger */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Trash}
            onPress={() => {}}
            variant="danger"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Danger</Text>
        </View>

        {/* Neutral */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Share}
            onPress={() => {}}
            variant="neutral"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Neutral</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================
// Example 3: FAB Sizes
// ============================================

export function FABSizesExample() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          FAB Sizes
        </Text>
        
        {/* Small (Mini FAB) */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Camera}
            onPress={() => {}}
            size="sm"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Small (48dp)</Text>
        </View>

        {/* Default */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Plus}
            onPress={() => {}}
            size="default"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Default (56dp)</Text>
        </View>

        {/* Large */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Plus}
            onPress={() => {}}
            size="lg"
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Large (64dp)</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================
// Example 4: Extended FAB (with label)
// ============================================

export function ExtendedFABExample() {
  const [showSheet, setShowSheet] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1">
        {/* Your screen content here */}
      </ScrollView>

      {/* Extended FAB with text label */}
      <ExtendedFAB
        icon={Plus}
        label="Add Transaction"
        onPress={() => setShowSheet(true)}
        variant="primary"
        accessibilityHint="Opens the add transaction form"
      />
    </SafeAreaView>
  );
}

// ============================================
// Example 5: FAB States
// ============================================

export function FABStatesExample() {
  const [isLoading, setIsLoading] = useState(false);

  const handlePress = () => {
    setIsLoading(true);
    setTimeout(() => setIsLoading(false), 2000);
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          FAB States
        </Text>
        
        {/* Loading State */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Plus}
            onPress={() => {}}
            loading={true}
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Loading State</Text>
        </View>

        {/* Disabled State */}
        <View className="flex-row items-center gap-4 mb-4">
          <FAB
            icon={Plus}
            onPress={() => {}}
            disabled={true}
            position="custom"
            right={undefined}
            bottom={undefined}
          />
          <Text className="text-muted-foreground">Disabled State</Text>
        </View>

        {/* Interactive Loading */}
        <View className="mt-4">
          <Text className="text-muted-foreground mb-2">
            Tap to see loading state (2 seconds):
          </Text>
          <FAB
            icon={Plus}
            onPress={handlePress}
            loading={isLoading}
            position="custom"
            right={undefined}
            bottom={undefined}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================
// Example 6: FAB Positioning
// ============================================

export function FABPositioningExample() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          FAB Positions (with TabBar)
        </Text>
        
        <Text className="text-muted-foreground mb-2">
          Default: Bottom-right with automatic TabBar spacing
        </Text>
      </ScrollView>

      {/* This FAB will automatically position above the TabBar */}
      <FAB
        icon={Plus}
        onPress={() => {}}
        hasTabBar={true}
        accessibilityLabel="Add transaction"
      />
    </SafeAreaView>
  );
}

// ============================================
// Example 7: Custom Positioning
// ============================================

export function CustomPositioningExample() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          Custom Positions
        </Text>
      </ScrollView>

      {/* Bottom-left position */}
      <FAB
        icon={Edit}
        onPress={() => {}}
        position="bottom-left"
        variant="secondary"
        accessibilityLabel="Edit"
      />

      {/* Another FAB at bottom-right */}
      <FAB
        icon={Plus}
        onPress={() => {}}
        position="bottom-right"
        accessibilityLabel="Add"
      />
    </SafeAreaView>
  );
}

// ============================================
// Example 8: Screen without TabBar
// ============================================

export function NoTabBarExample() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 p-5">
        <Text className="text-lg font-semibold text-foreground mb-4">
          Screen without TabBar
        </Text>
        <Text className="text-muted-foreground">
          FAB positioned at safe area bottom
        </Text>
      </ScrollView>

      {/* For screens without TabBar */}
      <FAB
        icon={Plus}
        onPress={() => {}}
        hasTabBar={false}
        accessibilityLabel="Add transaction"
      />
    </SafeAreaView>
  );
}

// ============================================
// Example 9: Migration from inline FAB
// ============================================

export function MigrationExample() {
  const [showSheet, setShowSheet] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1">
        {/* Your screen content here */}
      </ScrollView>

      {/* 
        BEFORE (Old inline implementation):
        
        <Pressable
          onPress={() => setShowAddSheet(true)}
          className="absolute bottom-6 right-5 w-14 h-14 bg-primary rounded-full shadow-lg items-center justify-center active:bg-primary/90"
          style={{
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 4.65,
            elevation: 8,
          }}
        >
          <Icon as={Plus} size={24} className="text-primary-foreground" />
        </Pressable>
      */}

      {/* AFTER (Using FAB component): */}
      <FAB
        icon={Plus}
        onPress={() => setShowSheet(true)}
        accessibilityLabel="Add transaction"
        accessibilityHint="Opens the add transaction form"
      />

      <AddTransactionSheet
        isOpen={showSheet}
        onClose={() => setShowSheet(false)}
        title="Add Transaction"
      >
        <View />
      </AddTransactionSheet>
    </SafeAreaView>
  );
}

// ============================================
// Example 10: Complete Implementation Reference
// ============================================

/**
 * Complete implementation for the Personal Screen (index.tsx)
 * 
 * This shows how to replace the existing inline FAB implementation
 * with the new FAB component.
 */
export const PersonalScreenExample = `
import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';

import { FAB } from '@/components/ui/fab';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { TransactionRow } from '@/components/TransactionRow';

export default function PersonalScreen() {
  const [showAddSheet, setShowAddSheet] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {/* Header and content... */}
      
      {/* Transaction List */}
      <SectionList
        sections={groupedTransactions}
        // ... other props
      />

      {/* NEW: Replace inline FAB with FAB component */}
      <FAB
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        accessibilityLabel="Add transaction"
        accessibilityHint="Opens the add transaction form"
      />

      {/* Add Transaction Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Transaction"
      />
    </SafeAreaView>
  );
}
`;
