/**
 * FloatingButton Test/Usage Examples
 * 
 * This file demonstrates the FloatingButton component usage
 * as specified in the requirements.
 */

import { View } from 'react-native';
import { Plus, Edit, Trash, Check } from 'lucide-react-native';
import { FloatingButton } from './floating-button';

// ============================================================================
// Test 1: Basic Primary FAB (most common usage)
// ============================================================================
export function BasicExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        onPress={() => console.log('Add pressed')}
        accessibilityLabel="Add new item"
      />
    </View>
  );
}

// ============================================================================
// Test 2: All Variants
// ============================================================================
export function VariantExamples() {
  return (
    <View className="flex-1 p-5 flex-row gap-4">
      <FloatingButton
        icon={Plus}
        variant="primary"
        onPress={() => {}}
        accessibilityLabel="Primary action"
      />
      <FloatingButton
        icon={Edit}
        variant="secondary"
        onPress={() => {}}
        accessibilityLabel="Secondary action"
      />
      <FloatingButton
        icon={Trash}
        variant="danger"
        onPress={() => {}}
        accessibilityLabel="Delete action"
      />
      <FloatingButton
        icon={Check}
        variant="success"
        onPress={() => {}}
        accessibilityLabel="Success action"
      />
    </View>
  );
}

// ============================================================================
// Test 3: All Sizes (48dp, 56dp, 64dp)
// ============================================================================
export function SizeExamples() {
  return (
    <View className="flex-1 p-5 flex-row gap-4 items-center">
      <FloatingButton
        icon={Plus}
        size="sm"
        onPress={() => {}}
        accessibilityLabel="Small FAB"
      />
      <FloatingButton
        icon={Plus}
        size="default"
        onPress={() => {}}
        accessibilityLabel="Default FAB"
      />
      <FloatingButton
        icon={Plus}
        size="lg"
        onPress={() => {}}
        accessibilityLabel="Large FAB"
      />
    </View>
  );
}

// ============================================================================
// Test 4: All Positions
// ============================================================================
export function PositionExamples() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        position="bottom-right"
        onPress={() => {}}
        accessibilityLabel="Bottom right"
      />
      <FloatingButton
        icon={Edit}
        position="bottom-left"
        variant="secondary"
        onPress={() => {}}
        accessibilityLabel="Bottom left"
      />
      <FloatingButton
        icon={Check}
        position="bottom-center"
        variant="success"
        onPress={() => {}}
        accessibilityLabel="Bottom center"
      />
    </View>
  );
}

// ============================================================================
// Test 5: Custom Offsets
// ============================================================================
export function CustomOffsetExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        bottomOffset={120}
        horizontalOffset={30}
        onPress={() => {}}
        accessibilityLabel="Custom offset FAB"
      />
    </View>
  );
}

// ============================================================================
// Test 6: No Animation
// ============================================================================
export function NoAnimationExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        animated={false}
        onPress={() => {}}
        accessibilityLabel="No animation FAB"
      />
    </View>
  );
}

// ============================================================================
// Test 7: Custom Shadow & Elevation
// ============================================================================
export function CustomShadowExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        shadowOpacity={0.5}
        elevation={12}
        onPress={() => {}}
        accessibilityLabel="Custom shadow FAB"
      />
    </View>
  );
}

// ============================================================================
// Test 8: Disabled State
// ============================================================================
export function DisabledExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        disabled
        onPress={() => {}}
        accessibilityLabel="Disabled FAB"
      />
    </View>
  );
}

// ============================================================================
// Test 9: With testID for testing
// ============================================================================
export function TestIDExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        testID="add-fab"
        onPress={() => {}}
        accessibilityLabel="Add button"
      />
    </View>
  );
}

// ============================================================================
// Test 10: Custom Press Scale
// ============================================================================
export function CustomPressScaleExample() {
  return (
    <View className="flex-1">
      <FloatingButton
        icon={Plus}
        pressScale={0.9}
        onPress={() => {}}
        accessibilityLabel="Custom press scale FAB"
      />
    </View>
  );
}
