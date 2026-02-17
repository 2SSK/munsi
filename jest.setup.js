/**
 * Jest Setup File
 * 
 * IMPORTANT: NativeWind v4 Compatibility Issue
 * ==========================================
 * NativeWind v4's cssInterop function causes Jest module factory errors.
 * Current workaround: Skip UI component tests (configured in jest.config.js)
 * 
 * Affected components:
 * - src/components/ui/* (all shadcn/ui components)
 * - src/shared/ui/* (shared UI components)
 * 
 * Status: Testing business logic only (~60% coverage)
 * Next steps: Revisit when NativeWind v5 releases or switch to Vitest
 * 
 * Note: @testing-library/react-native v12.4+ includes built-in matchers
 * No need to import jest-native separately
 */

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock expo-router
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  }),
  useLocalSearchParams: () => ({}),
  usePathname: () => '/',
  useSegments: () => [],
  Tabs: {
    Screen: () => null,
  },
  Stack: {
    Screen: () => null,
  },
  Link: 'Link',
  Redirect: 'Redirect',
}));

// Mock expo-system-ui
jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(),
  setStatusBarStyle: jest.fn(),
}));

// Mock expo-status-bar
jest.mock('expo-status-bar', () => ({
  StatusBar: 'StatusBar',
}));

// Mock ThemeContext to avoid NativeWind cssInterop issues
jest.mock('@/context/ThemeContext', () => ({
  ThemeProvider: ({ children }) => children,
  useTheme: () => ({
    theme: 'light',
    setTheme: jest.fn(),
    isDark: false,
    toggleTheme: jest.fn(),
  }),
  ThemeMode: {
    LIGHT: 'light',
    DARK: 'dark',
    SYSTEM: 'system',
  },
}));

// NativeWind mock is in __mocks__/nativewind.js (auto-discovered by Jest)

// Mock Reanimated
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  Reanimated.default.call = () => {};
  return Reanimated;
});

// Mock react-native-gesture-handler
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
    gestureHandlerRootHOC: jest.fn(),
    Directions: {},
  };
});

// Mock lucide-react-native icons
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const View = require('react-native/Libraries/Components/View/View');
  
  const createMockIcon = (name) => {
    const Icon = (props) => React.createElement(View, { testID: `icon-${name}`, ...props });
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

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
}));

// Mock @rn-primitives/portal
jest.mock('@rn-primitives/portal', () => ({
  PortalHost: 'PortalHost',
  Portal: 'Portal',
}));

// Suppress console warnings in tests
global.console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
};

// Set up fake timers
jest.useFakeTimers();
