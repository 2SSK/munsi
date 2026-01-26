# Munsi - React Native App

A React Native application built with Expo, featuring modern UI components and navigation.

## Features

- **Expo Router**: File-based navigation system
- **Tab Navigation**: Home and Settings tabs with Lucide icons (House, Settings)
- **UI Components**: Custom components including alerts, buttons, checkboxes, dialogs, dropdown menus, and selects
- **Icons**: Lucide React Native icons wrapped in a custom Icon component with Nativewind styling
- **Theming**: Dark/Light theme support
- **TypeScript**: Full TypeScript support for type safety
- **Safe Area Handling**: Proper screen safe areas for different devices
- **Custom Fonts**: JetBrains Mono font integration

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd munsi
   ```

2. Install dependencies:
   ```bash
   npm install
   # or
   yarn install
   ```

3. Start the development server:
   ```bash
   npm start
   # or
   yarn start
   ```

## Usage

- **Navigation**: Use the tab bar to switch between Home and Settings screens
- **Themes**: Toggle between dark and light themes in the Settings tab
- **Customization**: Modify themes in `constants/theme.ts`
- **Adding Screens**: Create new screens in `app/(tabs)/` directory

## Scripts

- `npm start` / `yarn start`: Start Expo development server
- `npm run android` / `yarn android`: Run on Android emulator/device
- `npm run ios` / `yarn ios`: Run on iOS simulator/device
- `npm run web` / `yarn web`: Run in web browser

## Project Structure

```
src/
├── app/                 # App screens and navigation
│   └── (tabs)/         # Tab-based screens
├── components/
│   ├── ui/             # Reusable UI components
│   │   ├── icon.tsx    # Custom icon wrapper
│   │   └── ...         # Other components
└── constants/          # App constants (themes, etc.)
```

## Technologies

- React Native
- Expo
- TypeScript
- Nativewind (Tailwind CSS for React Native)
- Lucide React Native (Icons)
- shadcn/ui components</content>
<parameter name="filePath">README.md