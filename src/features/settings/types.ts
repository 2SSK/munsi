import type { ThemeMode } from '@/providers';

export type { ThemeMode };

export type SettingsView = 
  | 'main' 
  | 'configuration' 
  | 'accounts' 
  | 'passcode' 
  | 'backup' 
  | 'feedback' 
  | 'help';

export interface SettingsState {
  theme: ThemeMode;
  currency: string;
  language: string;
  notifications: boolean;
  biometricAuth: boolean;
  isLoading: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  defaultAccount: string | null;
  categories: string[];
}
