// Simplified mock for nativewind - avoid cssInterop Babel issues
const mockColorScheme = {
  colorScheme: 'light',
  setColorScheme: () => {},
  toggleColorScheme: () => {},
};

module.exports = {
  useColorScheme: () => mockColorScheme,
  cssInterop: (component) => component,
};
