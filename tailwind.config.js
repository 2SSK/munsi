/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        "background-secondary": "hsl(var(--background-secondary))",
        foreground: "hsl(var(--foreground))",
        primary: "hsl(var(--primary))",
        "primary-foreground": "hsl(var(--primary-foreground))",
        secondary: "hsl(var(--secondary))",
        "secondary-foreground": "hsl(var(--secondary-foreground))",
        surface: "hsl(var(--card))",
        card: "hsl(var(--card))",
        "card-foreground": "hsl(var(--card-foreground))",
        popover: "hsl(var(--popover))",
        "popover-foreground": "hsl(var(--popover-foreground))",
        accent: "hsl(var(--accent))",
        "accent-foreground": "hsl(var(--accent-foreground))",
        muted: "hsl(var(--muted))",
        "muted-foreground": "hsl(var(--muted-foreground))",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        danger: "hsl(var(--destructive))",
        warning: "hsl(var(--warning))",
        success: "hsl(var(--success))",
        "success-foreground": "hsl(var(--success-foreground))",
        expense: "hsl(var(--expense))",
        "expense-foreground": "hsl(var(--expense-foreground))",
        info: "hsl(var(--accent))",
        destructive: "hsl(var(--destructive))",
        "destructive-foreground": "hsl(var(--destructive-foreground))",
        "tab-bar": "hsl(var(--tab-bar))",
        "tab-inactive": "hsl(var(--tab-inactive))",
        "tab-active": "hsl(var(--tab-active))",
        overlay: "hsl(var(--overlay))",
      },
      fontFamily: {
        // One family per face: Android cannot resolve `fontWeight` to another
        // face of a custom font, so `font-sans-semibold` picks the SemiBold
        // file instead of `font-semibold` asking for weight 600. Never use
        // `font-medium`/`font-semibold`/`font-bold` on sans text. Keep in sync
        // with src/shared/theme/fonts.ts (a test checks). Inter is loaded at
        // runtime by useFonts in src/app/_layout.tsx.
        sans: ['Inter_400Regular'],
        'sans-medium': ['Inter_500Medium'],
        'sans-semibold': ['Inter_600SemiBold'],
        'sans-bold': ['Inter_700Bold'],
        // Bundled via the expo-font config plugin (app.json); the registered
        // family is the file's PostScript name on both platforms.
        mono: ['JetBrainsMono-Medium'],
      },
    },
  },
  plugins: [],
};
