/**
 * Jest Setup File
 * 
 * Comprehensive mock configuration for React Native/Expo/Supabase testing.
 * 
 * NativeWind v4 Compatibility Note:
 * =================================
 * NativeWind v4's cssInterop function causes Jest module factory errors.
 * Current workaround: Skip UI component tests (configured in jest.config.js)
 * 
 * Affected components:
 * - src/components/ui/* (all shadcn/ui components)
 * - src/shared/ui/* (shared UI components)
 * 
 * Status: Testing business logic and services
 * Next steps: Revisit when NativeWind v5 releases or switch to Vitest
 */

// ==========================================
// Timers Configuration
// ==========================================

// Use real timers by default for better async handling
// Tests can switch to fake timers when needed
jest.useRealTimers();

// ==========================================
// React Native Core Mocks
// ==========================================

// AsyncStorage - official mock
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Reanimated - required for animations
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  Reanimated.default.call = () => {};
  return Reanimated;
});

// Gesture Handler - required for touch interactions
jest.mock('react-native-gesture-handler', () => {
  const View = require('react-native/Libraries/Components/View/View');
  return {
    Swipeable: View,
    DrawerLayout: View,
    State: {},
    ScrollView: View,
    Slider: View,
    Switch: View,
    TextInput: View,
    ToolbarAndroid: View,
    ViewPagerAndroid: View,
    DrawerLayoutAndroid: View,
    WebView: View,
    NativeViewGestureHandler: View,
    TapGestureHandler: View,
    FlingGestureHandler: View,
    ForceTouchGestureHandler: View,
    LongPressGestureHandler: View,
    PanGestureHandler: View,
    PinchGestureHandler: View,
    RotationGestureHandler: View,
    RawButton: View,
    BaseButton: View,
    RectButton: View,
    BorderlessButton: View,
    FlatList: View,
    gestureHandlerRootHOC: jest.fn((component) => component),
    Directions: {},
  };
});

// Safe Area Context - required for layout
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
}));

// ==========================================
// NativeWind Mock
// ==========================================

// Mock NativeWind's colorScheme for theme testing
jest.mock('nativewind', () => ({
  colorScheme: {
    set: jest.fn(),
    get: jest.fn(() => 'light'),
  },
  cssInterop: jest.fn((component) => component),
  useColorScheme: jest.fn(() => ({
    colorScheme: 'light',
    setColorScheme: jest.fn(),
    toggleColorScheme: jest.fn(),
  })),
}));

// ==========================================
// Expo Mocks
// ==========================================

// Expo Router - navigation
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    dismiss: jest.fn(),
    dismissAll: jest.fn(),
    setParams: jest.fn(),
    navigate: jest.fn(),
  },
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    dismiss: jest.fn(),
    dismissAll: jest.fn(),
    setParams: jest.fn(),
    navigate: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  usePathname: () => '/',
  useSegments: () => [],
  useGlobalSearchParams: () => ({}),
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    reset: jest.fn(),
  }),
  Tabs: {
    Screen: () => null,
  },
  Stack: {
    Screen: () => null,
  },
  Link: 'Link',
  Redirect: 'Redirect',
  Slot: 'Slot',
}));

// Expo System UI
jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
  setStatusBarStyle: jest.fn(() => Promise.resolve()),
}));

// Expo Status Bar
jest.mock('expo-status-bar', () => ({
  StatusBar: 'StatusBar',
}));

// Expo Constants
jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        supabaseUrl: 'https://test.supabase.co',
        supabaseAnonKey: 'test-anon-key',
      },
    },
  },
}));

// Expo Font
jest.mock('expo-font', () => ({
  loadAsync: jest.fn(() => Promise.resolve()),
  isLoaded: jest.fn(() => true),
}));

// Expo Linear Gradient
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: 'LinearGradient',
}));

// Expo Blur
jest.mock('expo-blur', () => ({
  BlurView: 'BlurView',
  BlurTint: {
    dark: 'dark',
    light: 'light',
    extraLight: 'extraLight',
  },
}));

// ==========================================
// RN Primitives Mocks
// ==========================================

// Only mock packages that are installed in package.json

jest.mock('@rn-primitives/portal', () => ({
  PortalHost: 'PortalHost',
  Portal: 'Portal',
}));

jest.mock('@rn-primitives/avatar', () => ({
  Avatar: 'Avatar',
  AvatarImage: 'AvatarImage',
  AvatarFallback: 'AvatarFallback',
}));

jest.mock('@rn-primitives/checkbox', () => ({
  Checkbox: 'Checkbox',
}));

jest.mock('@rn-primitives/dialog', () => ({
  Dialog: 'Dialog',
  DialogContent: 'DialogContent',
  DialogTrigger: 'DialogTrigger',
  DialogClose: 'DialogClose',
}));

jest.mock('@rn-primitives/dropdown-menu', () => ({
  DropdownMenu: 'DropdownMenu',
  DropdownMenuContent: 'DropdownMenuContent',
  DropdownMenuTrigger: 'DropdownMenuTrigger',
  DropdownMenuItem: 'DropdownMenuItem',
}));

jest.mock('@rn-primitives/label', () => ({
  Label: 'Label',
}));

jest.mock('@rn-primitives/popover', () => ({
  Popover: 'Popover',
  PopoverContent: 'PopoverContent',
  PopoverTrigger: 'PopoverTrigger',
}));

jest.mock('@rn-primitives/progress', () => ({
  Progress: 'Progress',
}));

jest.mock('@rn-primitives/select', () => ({
  Select: 'Select',
  SelectContent: 'SelectContent',
  SelectTrigger: 'SelectTrigger',
  SelectValue: 'SelectValue',
  SelectItem: 'SelectItem',
}));

jest.mock('@rn-primitives/separator', () => ({
  Separator: 'Separator',
}));

jest.mock('@rn-primitives/slot', () => ({
  Slot: 'Slot',
}));

jest.mock('@rn-primitives/switch', () => ({
  Switch: 'Switch',
}));

jest.mock('@rn-primitives/tabs', () => ({
  Tabs: 'Tabs',
  TabsList: 'TabsList',
  TabsTrigger: 'TabsTrigger',
  TabsContent: 'TabsContent',
}));

// ==========================================
// Icon Library Mock
// ==========================================

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const View = require('react-native/Libraries/Components/View/View');
  
  const createMockIcon = (name) => {
    const Icon = (props) => React.createElement(View, { 
      testID: `icon-${name.toLowerCase()}`, 
      ...props 
    });
    Icon.displayName = name;
    return Icon;
  };
  
  return new Proxy({}, {
    get: (target, prop) => {
      if (prop === '__esModule') return true;
      return createMockIcon(prop);
    },
  });
});

// ==========================================
// Application Context Mocks
// ==========================================

// Theme Context - using the provider pattern
jest.mock('@/context/ThemeContext', () => ({
  ThemeProvider: ({ children }) => children,
  useTheme: () => ({
    theme: 'light',
    setTheme: jest.fn(),
    isDark: false,
    toggleTheme: jest.fn(),
    resolvedTheme: 'light',
    isLoading: false,
  }),
  ThemeMode: {
    LIGHT: 'light',
    DARK: 'dark',
    SYSTEM: 'system',
  },
}));

// ==========================================
// Global Test Utilities
// ==========================================

// Suppress console output in tests (comment out for debugging)
// global.console = {
//   ...console,
//   error: jest.fn(),
//   warn: jest.fn(),
//   log: jest.fn(),
// };

// Global test timeout
jest.setTimeout(10000);

// Fail on console errors (optional - helps catch issues)
const originalError = console.error;
console.error = (...args) => {
  // Filter out known React Native warnings
  const message = args[0];
  if (
    typeof message === 'string' &&
    (message.includes('componentWillMount') ||
     message.includes('componentWillReceiveProps') ||
     message.includes('componentWillUpdate'))
  ) {
    return;
  }
  originalError.call(console, ...args);
};

// ==========================================
// i18n
// ==========================================

// Real i18next init with the bundled locale files (not a mock), pinned to
// English so assertions on English copy hold whatever the machine locale is.
// Tests that exercise Hindi switch with `setLanguage('hi')` and switch back.
require('./src/i18n').default.changeLanguage('en');
