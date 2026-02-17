import Constants from 'expo-constants';

const ENV = (Constants.expoConfig?.extra?.env as string) || 'development';

export const config = {
  env: ENV,
  api: {
    baseUrl: ENV === 'production' 
      ? 'https://api.munsi.app/v1'
      : 'https://api.staging.munsi.app/v1',
    timeout: 30000,
  },
  storage: {
    prefix: '@munsi_',
  },
  features: {
    enableAnalytics: ENV === 'production',
    enableCrashReporting: true,
  },
} as const;

export type AppConfig = typeof config;
