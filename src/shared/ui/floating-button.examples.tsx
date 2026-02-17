/**
 * FloatingButton Component Examples & Integration Guide
 * 
 * This file demonstrates how to use the FloatingButton component
 * in various scenarios across the app.
 * 
 * NOTE: This is a documentation/example file. Do not import in production.
 */

import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Plus, Edit, Filter, Trash, Share, X } from 'lucide-react-native';
import { FloatingButton, FloatingButtonGroup } from './floating-button';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';

// ============================================================================
// EXAMPLE 1: Basic Usage (Replaces existing FAB in index.tsx)
// ============================================================================

export function ExpensesScreenExample() {
  const [showAddSheet, setShowAddSheet] = useState(false);

  return (
    <View className="flex-1 bg-background">
      {/* Screen content... */}
      
      {/* Simple FAB - Opens transaction sheet */}
      <FloatingButton
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
      />

      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Transaction"
      >
        {/* Sheet content */}
        <View className="p-5">
          <Text className="text-foreground">Transaction form here</Text>
        </View>
      </AddTransactionSheet>
    </View>
  );
}

// ============================================================================
// EXAMPLE 2: Business Screen FAB (Secondary variant)
// ============================================================================

export function BusinessScreenExample() {
  const [showAddSheet, setShowAddSheet] = useState(false);

  return (
    <View className="flex-1 bg-background">
      {/* Screen content... */}
      
      {/* FAB for adding income source */}
      <FloatingButton
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        // Uses default variant="default" and position="bottom-right"
      />

      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Income Source"
      >
        <View className="p-5">
          <Text className="text-foreground">Income source form</Text>
        </View>
      </AddTransactionSheet>
    </View>
  );
}

// ============================================================================
// EXAMPLE 3: People Screen FAB (Same pattern)
// ============================================================================

export function PeopleScreenExample() {
  const [showAddSheet, setShowAddSheet] = useState(false);

  return (
    <View className="flex-1 bg-background">
      {/* Screen content... */}
      
      <FloatingButton
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
      />

      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Person"
      >
        <View className="p-5">
          <Text className="text-foreground">Person form</Text>
        </View>
      </AddTransactionSheet>
    </View>
  );
}

// ============================================================================
// EXAMPLE 4: Different Variants
// ============================================================================

export function VariantExamples() {
  return (
    <View className="flex-1 bg-background p-5">
      {/* Primary (default) */}
      <FloatingButton
        icon={Plus}
        variant="default"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />

      {/* Secondary */}
      <FloatingButton
        icon={Edit}
        variant="secondary"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />

      {/* Destructive (for delete actions) */}
      <FloatingButton
        icon={Trash}
        variant="destructive"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />

      {/* Success (for positive actions) */}
      <FloatingButton
        icon={Plus}
        variant="success"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />

      {/* Outline (subtle) */}
      <FloatingButton
        icon={Filter}
        variant="outline"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />

      {/* Ghost (no background) */}
      <FloatingButton
        icon={X}
        variant="ghost"
        position="none"
        className="mb-4"
        onPress={() => {}}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 5: Different Sizes
// ============================================================================

export function SizeExamples() {
  return (
    <View className="flex-1 bg-background p-5 flex-row gap-4">
      {/* Small (48dp) */}
      <FloatingButton
        icon={Plus}
        size="sm"
        position="none"
        onPress={() => {}}
      />

      {/* Default (56dp) */}
      <FloatingButton
        icon={Plus}
        size="default"
        position="none"
        onPress={() => {}}
      />

      {/* Large (64dp) */}
      <FloatingButton
        icon={Plus}
        size="lg"
        position="none"
        onPress={() => {}}
      />

      {/* Extra Large (80dp) */}
      <FloatingButton
        icon={Plus}
        size="xl"
        position="none"
        onPress={() => {}}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 6: Different Positions
// ============================================================================

export function PositionExamples() {
  return (
    <View className="flex-1 bg-background">
      {/* Bottom right (default) */}
      <FloatingButton
        icon={Plus}
        position="bottom-right"
        onPress={() => {}}
      />

      {/* Bottom left */}
      <FloatingButton
        icon={Edit}
        position="bottom-left"
        variant="secondary"
        onPress={() => {}}
      />

      {/* Bottom center */}
      <FloatingButton
        icon={Share}
        position="bottom-center"
        variant="outline"
        onPress={() => {}}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 7: Custom Positioning
// ============================================================================

export function CustomPositionExample() {
  return (
    <View className="flex-1 bg-background">
      {/* No built-in position - use className for custom placement */}
      <FloatingButton
        icon={Filter}
        position="none"
        className="absolute top-32 right-5"
        variant="outline"
        onPress={() => {}}
      />

      {/* With custom shadow override */}
      <FloatingButton
        icon={Plus}
        position="none"
        className="absolute bottom-40 right-5"
        shadowStyle={{
          shadowColor: '#3b82f6',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.4,
          shadowRadius: 8,
          elevation: 10,
        }}
        onPress={() => {}}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 8: FAB Group (Speed Dial Pattern)
// ============================================================================

export function SpeedDialExample() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <View className="flex-1 bg-background">
      {/* Secondary actions (shown when main FAB is pressed) */}
      {isOpen && (
        <FloatingButtonGroup
          direction="vertical"
          spacing={12}
          className="absolute bottom-40 right-5"
        >
          <FloatingButton
            icon={Edit}
            size="sm"
            variant="secondary"
            position="none"
            animateEntry={false}
            onPress={() => {
              console.log('Edit');
              setIsOpen(false);
            }}
          />
          <FloatingButton
            icon={Share}
            size="sm"
            variant="secondary"
            position="none"
            animateEntry={false}
            onPress={() => {
              console.log('Share');
              setIsOpen(false);
            }}
          />
          <FloatingButton
            icon={Trash}
            size="sm"
            variant="destructive"
            position="none"
            animateEntry={false}
            onPress={() => {
              console.log('Delete');
              setIsOpen(false);
            }}
          />
        </FloatingButtonGroup>
      )}

      {/* Main FAB */}
      <FloatingButton
        icon={isOpen ? X : Plus}
        onPress={() => setIsOpen(!isOpen)}
        className={isOpen ? 'bg-secondary' : ''}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 9: Disabled State
// ============================================================================

export function DisabledExample() {
  const [isLoading, setIsLoading] = useState(false);

  return (
    <View className="flex-1 bg-background">
      <FloatingButton
        icon={Plus}
        disabled={isLoading}
        onPress={() => {
          setIsLoading(true);
          // Simulate async operation
          setTimeout(() => setIsLoading(false), 2000);
        }}
      />
      
      {isLoading && (
        <Text className="absolute bottom-36 right-5 text-muted-foreground text-sm">
          Loading...
        </Text>
      )}
    </View>
  );
}

// ============================================================================
// EXAMPLE 10: Without Entry Animation
// ============================================================================

export function NoAnimationExample() {
  return (
    <View className="flex-1 bg-background">
      {/* Useful when FAB appears conditionally and animation would be distracting */}
      <FloatingButton
        icon={Filter}
        animateEntry={false}
        onPress={() => {}}
      />
    </View>
  );
}

// ============================================================================
// EXAMPLE 11: Custom Icon Size & Styling
// ============================================================================

export function CustomIconExample() {
  return (
    <View className="flex-1 bg-background p-5 flex-row gap-4">
      <FloatingButton
        icon={Plus}
        iconSize={32}
        position="none"
        onPress={() => {}}
      />
      
      <FloatingButton
        icon={Plus}
        size="sm"
        iconSize={16}
        position="none"
        onPress={() => {}}
      />

      {/* Custom icon color override */}
      <FloatingButton
        icon={Plus}
        variant="outline"
        iconClassName="text-green-500"
        position="none"
        onPress={() => {}}
      />
    </View>
  );
}
