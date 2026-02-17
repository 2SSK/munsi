# Quick Start Guide

## Welcome to Munsi Development!

This guide will get you up and running with the Munsi React Native Expo application in under 5 minutes.

## Prerequisites

Before you begin, ensure you have the following installed:

### Required Software

| Software | Version | Purpose |
|----------|---------|---------|
| Node.js | 18.x or 20.x | JavaScript runtime |
| npm | 9.x or higher | Package manager |
| Git | 2.x or higher | Version control |
| VS Code | Latest | Recommended IDE |

### Optional (for device testing)

| Software | Purpose |
|----------|---------|
| Xcode | iOS Simulator |
| Android Studio | Android Emulator |
| Expo Go App | Physical device testing |

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd munsi
```

### 2. Install Dependencies

```bash
npm install
```

This will install all required dependencies including:
- Expo SDK
- React Native
- TypeScript
- NativeWind (Tailwind CSS)
- All UI component libraries

### 3. Configure Environment

Copy the environment template:

```bash
cp .env.example .env
```

For local development, the default values should work. Consult the team for any required API keys.

### 4. Start the Development Server

```bash
npm start
```

Or use the Expo CLI directly:

```bash
npx expo start
```

You should see the Expo development menu:

```
› Metro waiting on exp://192.168.1.xxx:8081
› Scan the QR code above with Expo Go (Android) or the Camera app (iOS)

› Press a │ open Android
› Press i │ open iOS simulator
› Press w │ open web
› Press r │ reload app
› Press m │ toggle menu
› Press d │ show developer tools
› Press ? │ show all commands
```

### 5. Run on Your Preferred Platform

#### Option A: iOS Simulator (Mac only)

```bash
npm run ios
```

Or press `i` in the terminal.

#### Option B: Android Emulator

```bash
npm run android
```

Or press `a` in the terminal.

#### Option C: Physical Device

1. Install **Expo Go** from the App Store (iOS) or Play Store (Android)
2. Scan the QR code shown in the terminal
3. The app will load on your device

#### Option D: Web Browser

```bash
npm run web
```

Or press `w` in the terminal.

## Verify Installation

Once the app is running, you should see:

1. **Splash Screen**: App logo with loading indicator
2. **Home Screen**: Overview dashboard with business summary
3. **Tab Navigation**: Four tabs at the bottom (Home, Business, People, Settings)
4. **Working Navigation**: Can switch between tabs

If you see any errors, check the [Troubleshooting](#troubleshooting) section.

## Project Structure Overview

```
munsi/
├── src/
│   ├── core/              # Core infrastructure
│   │   ├── database/      # SQLite, migrations
│   │   ├── navigation/    # Navigation config
│   │   ├── theme/         # Theming system
│   │   ├── utils/         # Shared utilities
│   │   └── types/         # Global types
│   ├── features/          # Feature modules
│   │   ├── auth/          # Authentication
│   │   ├── business/      # Business management
│   │   ├── people/        # People/Contacts
│   │   ├── transactions/  # Transaction management
│   │   ├── settings/      # App settings
│   │   └── analytics/     # Statistics
│   ├── components/        # Shared UI components
│   │   └── ui/            # Primitive components
│   ├── app/               # Expo Router screens
│   │   ├── (tabs)/        # Tab screens
│   │   ├── business/      # Business routes
│   │   ├── people/        # People routes
│   │   └── setting/       # Settings routes
│   └── assets/            # Images, fonts
├── docs/                  # Documentation
├── package.json           # Dependencies
└── app.json               # Expo configuration
```

## Development Workflow

### Running the App

```bash
# Start development server
npm start

# Run on iOS
npm run ios

# Run on Android
npm run android

# Run on web
npm run web
```

### Code Style

We use Prettier and ESLint for code formatting:

```bash
# Check code style
npm run lint

# Fix code style issues
npm run lint:fix

# Format with Prettier
npm run format
```

### Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test -- BusinessCard.test.tsx
```

### Type Checking

```bash
# Check TypeScript
npx tsc --noEmit
```

## Common Development Tasks

### Creating a New Component

```bash
# Use the generator
npm run generate:component Button

# Or manually:
# 1. Create file in src/components/ui/
# 2. Follow existing component patterns
# 3. Export from index.ts
```

### Creating a New Feature

```bash
# Use the feature generator
npm run generate:feature myFeature

# This creates:
# src/features/myFeature/
#   ├── components/
#   ├── hooks/
#   ├── screens/
#   ├── services/
#   ├── store/
#   ├── types/
#   ├── utils/
#   ├── index.ts
#   └── README.md
```

### Adding a New Screen

1. Create the screen file in appropriate location:
   - `src/app/(tabs)/screenName.tsx` - Tab screen
   - `src/app/featureName/screenName.tsx` - Stack screen

2. Follow existing screen patterns:
```typescript
// app/(tabs)/myScreen.tsx
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Screen } from '@/components/Screen';

export default function MyScreen() {
  return (
    <Screen>
      <View className="p-4">
        <Text className="text-2xl font-bold">My Screen</Text>
      </View>
    </Screen>
  );
}
```

### Working with Database

```typescript
// Example: Using the repository pattern
import { businessRepository } from '@/features/business';

// Fetch all businesses
const businesses = await businessRepository.getAll();

// Create a new business
const newBusiness = await businessRepository.create({
  name: 'My Business',
  type: 'retail',
});

// Update a business
await businessRepository.update(businessId, {
  name: 'Updated Name',
});
```

### Using State Management

```typescript
// Zustand store
import { useBusinessStore } from '@/features/business';

function MyComponent() {
  // Select specific state
  const businesses = useBusinessStore((state) => state.businesses);
  const fetchBusinesses = useBusinessStore((state) => state.fetchBusinesses);
  
  useEffect(() => {
    fetchBusinesses();
  }, []);
  
  return (
    <View>
      {businesses.map(b => (
        <Text key={b.id}>{b.name}</Text>
      ))}
    </View>
  );
}
```

## VS Code Setup

### Recommended Extensions

Install these extensions for the best development experience:

| Extension | Purpose |
|-----------|---------|
| ESLint | Linting |
| Prettier | Code formatting |
| Tailwind CSS IntelliSense | NativeWind autocomplete |
| TypeScript Importer | Auto-imports |
| React Native Tools | Debugging |
| Expo Tools | Expo integration |

### Workspace Settings

Create `.vscode/settings.json`:

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "typescript.preferences.importModuleSpecifier": "non-relative",
  "tailwindCSS.experimental.classRegex": [
    ["cva\\(([^)]*)\\)", "[^'\"]*['\"]([^'\"]+)['\"]"],
    ["cx\\(([^)]*)\\)", "(?:'|\"|`)([^']*)(?:'|\"|`)"]
  ]
}
```

## Git Workflow

### Branch Naming

```
feature/description     # New features
bugfix/description      # Bug fixes
hotfix/description      # Urgent fixes
refactor/description    # Code refactoring
docs/description        # Documentation
```

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add new business screen
fix: correct transaction calculation
docs: update README
refactor: simplify business repository
test: add business service tests
chore: update dependencies
```

### Pull Request Process

1. Create a feature branch from `main`
2. Make your changes
3. Run tests: `npm test`
4. Run linting: `npm run lint`
5. Push branch and create PR
6. Request review from team
7. Merge after approval

## Troubleshooting

### Metro Bundler Issues

```bash
# Clear Metro cache
npx expo start --clear

# Or
npm start -- --reset-cache
```

### iOS Build Issues

```bash
# Clean iOS build
cd ios && rm -rf build Pods Podfile.lock && pod install && cd ..

# Reset iOS completely
rm -rf ios
npx expo prebuild -p ios
```

### Android Build Issues

```bash
# Clean Android build
cd android && ./gradlew clean && cd ..

# Reset Android completely
rm -rf android
npx expo prebuild -p android
```

### Dependency Issues

```bash
# Remove node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Or use npm ci for clean install
npm ci
```

### TypeScript Issues

```bash
# Restart TypeScript server in VS Code
# Cmd+Shift+P → "TypeScript: Restart TS Server"

# Check for type errors
npx tsc --noEmit
```

### NativeWind Styles Not Applied

```bash
# Rebuild NativeWind
npx tailwindcss -i ./global.css -o ./node_modules/.cache/nativewind/global.css

# Or restart the dev server with clear cache
npm start -- --clear
```

## Getting Help

### Resources

- [Architecture Overview](../architecture/overview.md)
- [Feature Development Workflow](./feature-workflow.md)
- [Troubleshooting Guide](./troubleshooting.md)
- [API Documentation](../api/)

### Team Contacts

| Role | Name | Slack | Email |
|------|------|-------|-------|
| Tech Lead | [Name] | @techlead | techlead@example.com |
| Product Owner | [Name] | @product | product@example.com |
| Backend Lead | [Name] | @backend | backend@example.com |

### Communication Channels

- **Daily Standups**: 9:00 AM (Timezone)
- **Slack Channel**: #munsi-dev
- **Code Reviews**: GitHub PRs
- **Documentation**: This repo's `/docs`

## Next Steps

After completing this quick start:

1. Read the [Architecture Overview](./architecture-guide.md)
2. Review the [Feature Development Workflow](./feature-workflow.md)
3. Pick up your first task from the [Tracking Board](../tracking/master-todo.md)
4. Join the daily standup to introduce yourself

## Development Checklist

Use this checklist to ensure you're fully set up:

- [ ] Repository cloned
- [ ] Dependencies installed
- [ ] Development server starts
- [ ] App runs on preferred platform
- [ ] Can navigate between screens
- [ ] Tests run successfully
- [ ] Linting passes
- [ ] TypeScript compiles
- [ ] VS Code extensions installed
- [ ] Can create a branch
- [ ] Joined team Slack channels
- [ ] Introduced yourself to the team

Welcome to the team! 🚀
