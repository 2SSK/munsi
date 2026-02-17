const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Add path aliases for Metro
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@': __dirname + '/src',
  '@/features': __dirname + '/src/features',
  '@/shared': __dirname + '/src/shared',
  '@/services': __dirname + '/src/services',
  '@/providers': __dirname + '/src/providers',
  '@/config': __dirname + '/src/config',
};

module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
