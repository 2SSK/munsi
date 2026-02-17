# Troubleshooting Guide

## Common Issues & Solutions

### Table of Contents

1. [Build & Metro Issues](#build--metro-issues)
2. [TypeScript Issues](#typescript-issues)
3. [Navigation Issues](#navigation-issues)
4. [Database Issues](#database-issues)
5. [State Management Issues](#state-management-issues)
6. [Styling Issues](#styling-issues)
7. [Testing Issues](#testing-issues)
8. [Performance Issues](#performance-issues)
9. [iOS Specific](#ios-specific)
10. [Android Specific](#android-specific)

---

## Build & Metro Issues

### Metro Bundler Won't Start

**Symptoms**: Terminal hangs, "Metro bundler not starting"

**Solutions**:

```bash
# 1. Clear Metro cache
npx expo start --clear

# 2. Kill existing processes
npx kill-port 8081

# 3. Reset everything
rm -rf node_modules
rm -rf .expo
npm install
npx expo start --clear
```

### "Unable to resolve module"

**Symptoms**: Red screen with "Unable to resolve module X from Y"

**Solutions**:

```bash
# 1. Clear all caches
watchman watch-del-all
rm -rf node_modules
rm -rf .expo
npm install
npx expo start --clear

# 2. Check for circular dependencies
npx madge --circular src/

# 3. Verify import paths
# Make sure imports use @/ alias correctly
# ❌ import { Button } from '../../../components/ui/button'
# ✅ import { Button } from '@/components/ui/button'
```

### App Crashes on Startup

**Symptoms**: App opens and immediately closes

**Solutions**:

```bash
# 1. Check for JS errors
# Look at Metro logs carefully

# 2. Reset cache
npx expo start --clear

# 3. For native issues, rebuild
# iOS
cd ios && rm -rf build && cd .. && npx expo run:ios

# Android
cd android && ./gradlew clean && cd .. && npx expo run:android
```

### "JavaScript heap out of memory"

**Symptoms**: Build fails with memory error

**Solution**:

```bash
# Increase Node memory limit
export NODE_OPTIONS="--max-old-space-size=4096"
npm start
```

Add to `.bashrc` or `.zshrc` for persistence:
```bash
echo 'export NODE_OPTIONS="--max-old-space-size=4096"' >> ~/.zshrc
```

---

## TypeScript Issues

### "Cannot find module '@/components/ui'"

**Symptoms**: TypeScript can't resolve path aliases

**Solutions**:

1. Check `tsconfig.json`:
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

2. Restart TypeScript server in VS Code:
   - Cmd+Shift+P → "TypeScript: Restart TS Server"

3. Check for tsconfig.json errors:
```bash
npx tsc --showConfig
```

### Type errors in third-party libraries

**Symptoms**: Errors in node_modules

**Solution**:

```json
// tsconfig.json
{
  "compilerOptions": {
    "skipLibCheck": true
  }
}
```

### "Property X does not exist on type Y"

**Common causes**:
1. Missing type import
2. Outdated type definitions
3. Incorrect type assertion

**Solutions**:

```typescript
// 1. Import the type
import type { Business } from '@/features/business';

// 2. Update type definitions
npm update @types/react @types/react-native

// 3. Use proper type assertion
const business = data as Business;
// or
const business: Business = data;
```

---

## Navigation Issues

### "Route not found" or 404

**Symptoms**: "There is no route defined for key X"

**Solutions**:

1. Check file location:
```
app/
├── (tabs)/           # Tab group
│   └── business.tsx  # Tab screen
└── business/         # Stack routes
    └── [id].tsx      # Dynamic route
```

2. Verify route naming:
```typescript
// ✅ Correct dynamic route
app/business/[id].tsx

// ❌ Won't work as expected
app/business/:id.tsx
```

3. Check route parameters:
```typescript
// Accessing params
import { useLocalSearchParams } from 'expo-router';

export default function BusinessDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // id is now properly typed as string
}
```

### Navigation not working

**Symptoms**: `router.push()` doesn't navigate

**Solutions**:

```typescript
// 1. Import from expo-router
import { router } from 'expo-router';

// 2. Use correct path format
// ✅ Correct
router.push('/business/123');

// ❌ Incorrect
router.push('business/123');
router.push('./business/123');

// 3. For tabs, use group syntax
router.push('/(tabs)/business');

// 4. Check if you're in a navigator context
// Make sure the component is inside NavigationContainer
```

### "The action 'NAVIGATE' was not handled"

**Solution**:
```typescript
// Use router.replace instead for initial navigation
if (isFirstRun) {
  router.replace('/onboarding');
}
```

---

## Database Issues

### "no such table: businesses"

**Symptoms**: SQLite error saying table doesn't exist

**Solutions**:

1. Check migrations are running:
```typescript
// In app initialization
useEffect(() => {
  database.initialize().catch(console.error);
}, []);
```

2. Verify migration order:
```typescript
// migrations/index.ts
export const migrations = [
  migration001, // Must run first
  migration002,
  migration003,
];
```

3. Reset database (development only):
```bash
# iOS Simulator
rm ~/Library/Developer/CoreSimulator/Devices/[DEVICE_ID]/data/Containers/Data/Application/[APP_ID]/Documents/munsi.db

# Android Emulator
adb shell rm /data/data/com.yourpackage/databases/munsi.db
```

### "database is locked"

**Symptoms**: Concurrent database access errors

**Solutions**:

```typescript
// Use transactions for multiple operations
await db.withTransactionAsync(async () => {
  await db.runAsync('INSERT INTO ...', []);
  await db.runAsync('UPDATE ...', []);
});

// Or use proper async/await
await db.runAsync('INSERT INTO ...', []);
await db.runAsync('INSERT INTO ...', []); // Wait for first to complete
```

### Data not persisting

**Symptoms**: Data disappears after app restart

**Solutions**:

1. Check database initialization:
```typescript
// Make sure database is opened
const db = await SQLite.openDatabaseAsync('munsi.db');
```

2. Verify transactions are committed:
```typescript
// Without transaction wrapper, each operation auto-commits
await db.runAsync('INSERT ...'); // Auto-commits

// With transaction
await db.withTransactionAsync(async () => {
  await db.runAsync('INSERT ...');
  // Must complete without error to commit
});
```

### "FOREIGN KEY constraint failed"

**Solution**:
```typescript
// Check related entity exists before inserting
const business = await businessRepository.getById(businessId);
if (!business) {
  throw new Error('Business not found');
}

// Or use ON DELETE CASCADE in schema
await db.execAsync(`
  CREATE TABLE transactions (
    business_id TEXT REFERENCES businesses(id) ON DELETE CASCADE
  )
`);
```

---

## State Management Issues

### Component not re-rendering on state change

**Symptoms**: Store updates but component doesn't refresh

**Solutions**:

```typescript
// ❌ Bad: Subscribes to entire store
const { businesses, addBusiness } = useBusinessStore();

// ✅ Good: Subscribe only to needed state
const businesses = useBusinessStore((state) => state.businesses);
const addBusiness = useBusinessStore((state) => state.addBusiness);

// ✅ Also good: Use selectors with useCallback for computed values
const total = useBusinessStore(
  useCallback((state) => 
    state.businesses.reduce((sum, b) => sum + b.balance, 0),
    []
  )
);
```

### State updates not persisting

**Symptoms**: State resets on app restart

**Solution**:
```typescript
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useStore = create(
  persist(
    (set) => ({
      // state
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
```

### "Cannot update component while rendering"

**Solution**:
```typescript
// ❌ Bad: Setting state during render
useEffect(() => {
  setData(fetchData());
}, []);

// ✅ Good: Use proper async handling
useEffect(() => {
  let mounted = true;
  
  fetchData().then((data) => {
    if (mounted) {
      setData(data);
    }
  });
  
  return () => {
    mounted = false;
  };
}, []);
```

---

## Styling Issues

### NativeWind classes not applying

**Symptoms**: Styles don't appear

**Solutions**:

1. Check NativeWind setup:
```javascript
// babel.config.js
module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['nativewind/babel'],
  };
};
```

2. Regenerate styles:
```bash
npx tailwindcss -i ./global.css -o ./node_modules/.cache/nativewind/global.css
```

3. Check class names are valid:
```typescript
// ❌ Invalid classes
className="w-100px"  // Use w-[100px] or w-24
className="text-red" // Use text-red-500

// ✅ Valid classes
className="w-24 h-24 bg-blue-500"
```

4. Verify content config:
```javascript
// tailwind.config.js
module.exports = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  // ...
};
```

### Dark mode not working

**Solutions**:

```typescript
// Check theme is applied at root
import { useColorScheme } from 'nativewind';

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  
  return (
    <View className={colorScheme === 'dark' ? 'dark' : ''}>
      {/* Content */}
    </View>
  );
}

// Use dark: prefix for dark mode styles
<Text className="text-black dark:text-white">
  Hello
</Text>
```

### Styles inconsistent on iOS/Android

**Common issues**:
1. Default padding on TextInput (Android)
2. Border radius differences
3. Shadow differences

**Solutions**:
```typescript
// Normalize TextInput padding
<Input 
  className="py-2 px-4"
  style={{ paddingVertical: 8, paddingHorizontal: 16 }} // Fallback
/>

// Consistent shadows
className="shadow-md"
style={{
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.25,
  shadowRadius: 3.84,
  elevation: 5, // Android
}}
```

---

## Testing Issues

### "Cannot find module '@/components' from test file"

**Solution**:
```javascript
// jest.config.js
module.exports = {
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
```

### Tests failing with "act() warnings"

**Solution**:
```typescript
import { waitFor, act } from '@testing-library/react-native';

// Wrap state updates in act
await act(async () => {
  fireEvent.press(button);
});

// Or use waitFor for async operations
await waitFor(() => {
  expect(screen.getByText('Success')).toBeTruthy();
});
```

### "Native module cannot be null"

**Solution**:
```javascript
// jest.setup.js
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));
```

---

## Performance Issues

### Slow list rendering

**Solutions**:

```typescript
// Use FlashList instead of FlatList
import { FlashList } from '@shopify/flash-list';

<FlashList
  data={items}
  renderItem={renderItem}
  estimatedItemSize={100} // Required!
/>

// Memoize list items
const renderItem = useCallback(({ item }) => (
  <ListItem item={item} />
), []);

// Memoize item component
const ListItem = memo(({ item }) => {
  return <View>...</View>;
});
```

### App is slow/janky

**Solutions**:

1. Use React DevTools Profiler
2. Check for unnecessary re-renders:
```typescript
// Use React DevTools to highlight updates
// Or use why-did-you-render in development
```

3. Optimize context usage:
```typescript
// Split contexts to avoid unnecessary updates
const ThemeContext = createContext();
const UserContext = createContext();
// Instead of one big AppContext
```

4. Use proper memoization:
```typescript
// Memoize expensive computations
const sortedData = useMemo(() => {
  return data.sort((a, b) => b.date - a.date);
}, [data]);

// Memoize callbacks
const handlePress = useCallback(() => {
  onItemPress(item.id);
}, [item.id, onItemPress]);
```

### Large bundle size

**Solutions**:

```bash
# Analyze bundle
npx expo-bundle-visualizer

# Check for duplicate dependencies
npx npm-check-duplicates

# Remove unused dependencies
npm prune
```

---

## iOS Specific

### Xcode build fails

```bash
# Clean build
cd ios
rm -rf build
rm -rf Pods
rm Podfile.lock
pod deintegrate
pod install
cd ..
npx expo run:ios
```

### "No bundle URL present"

**Solutions**:
1. Ensure Metro bundler is running
2. Check iOS simulator network settings
3. Try different simulator device

### App icon not showing

```bash
# Rebuild iOS after icon changes
cd ios && rm -rf build && cd ..
npx expo prebuild -p ios
```

### Keyboard covers input

**Solution**:
```typescript
import { KeyboardAvoidingView, Platform } from 'react-native';

<KeyboardAvoidingView
  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
  style={{ flex: 1 }}
>
  {/* Content */}
</KeyboardAvoidingView>
```

---

## Android Specific

### Gradle build fails

```bash
# Clean build
cd android
./gradlew clean
cd ..
npx expo run:android

# Or reset completely
rm -rf android
npx expo prebuild -p android
```

### "Unable to load script"

**Solutions**:
1. Ensure Metro bundler is running
2. Check AndroidManifest.xml has proper permissions
3. Try:
```bash
adb reverse tcp:8081 tcp:8081
```

### App crashes with "OutOfMemoryError"

**Solution**:
```groovy
// android/gradle.properties
org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=512m
```

### Text is cut off

**Solution**:
```typescript
// Android needs explicit height for text
<Text 
  className="text-base"
  style={{ lineHeight: 24 }}
>
  Content
</Text>
```

---

## Getting More Help

### Debug Logging

```typescript
// Add detailed logging
if (__DEV__) {
  console.log('Debug:', {
    data,
    state,
    props,
  });
}

// Or use a logger
import { logger } from '@/core/utils/logger';
logger.debug('Loading businesses', { filter, sort });
```

### Error Boundaries

```typescript
// components/ErrorBoundary.tsx
export class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error, errorInfo) {
    // Log to error service
    console.error('Error caught:', error, errorInfo);
  }
  
  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}
```

### Still Stuck?

1. Check [Expo Documentation](https://docs.expo.dev/)
2. Search [React Native Issues](https://github.com/facebook/react-native/issues)
3. Ask in team Slack: #munsi-dev
4. Create a minimal reproduction

---

**Last Updated**: 2026-02-16
