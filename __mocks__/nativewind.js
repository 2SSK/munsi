/**
 * NativeWind Mock
 * 
 * Comprehensive mock for NativeWind v4 to avoid cssInterop Babel issues in Jest.
 * Provides passthrough components and color scheme utilities.
 * 
 * This mock is automatically loaded by Jest's moduleNameMapper.
 */

const React = require('react');

// Mock color scheme state
const colorSchemeState = {
  current: 'light',
};

/**
 * useColorScheme hook mock
 * Returns color scheme utilities for testing
 */
const useColorScheme = () => ({
  colorScheme: colorSchemeState.current,
  setColorScheme: (scheme) => {
    colorSchemeState.current = scheme;
  },
  toggleColorScheme: () => {
    colorSchemeState.current = colorSchemeState.current === 'light' ? 'dark' : 'light';
  },
});

/**
 * cssInterop mock
 * In NativeWind v4, this wraps components to enable className support.
 * For testing, we simply return the component unchanged.
 * 
 * @param {React.Component} component - Component to wrap
 * @param {Object} options - Interop options (ignored in mock)
 * @returns {React.Component} Unchanged component
 */
const cssInterop = (component, options) => component;

/**
 * styled mock
 * In NativeWind, this creates styled components.
 * For testing, we return a pass-through component.
 * 
 * @param {React.Component} component - Component to style
 * @param {Object} styles - Style configuration (ignored in mock)
 * @returns {React.Component} Wrapped component
 */
const styled = (component, styles = {}) => {
  const StyledComponent = React.forwardRef((props, ref) => {
    return React.createElement(component, { ...props, ref });
  });
  StyledComponent.displayName = `Styled(${component.displayName || component.name || 'Component'})`;
  return StyledComponent;
};

/**
 * View mock with className passthrough
 */
const View = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('View', { ...rest, ref });
});
View.displayName = 'View';

/**
 * Text mock with className passthrough
 */
const Text = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('Text', { ...rest, ref });
});
Text.displayName = 'Text';

/**
 * Image mock with className passthrough
 */
const Image = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('Image', { ...rest, ref });
});
Image.displayName = 'Image';

/**
 * ScrollView mock with className passthrough
 */
const ScrollView = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('ScrollView', { ...rest, ref });
});
ScrollView.displayName = 'ScrollView';

/**
 * FlatList mock with className passthrough
 */
const FlatList = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('FlatList', { ...rest, ref });
});
FlatList.displayName = 'FlatList';

/**
 * TouchableOpacity mock with className passthrough
 */
const TouchableOpacity = React.forwardRef((props, ref) => {
  const { className, ...rest } = props;
  return React.createElement('TouchableOpacity', { ...rest, ref });
});
TouchableOpacity.displayName = 'TouchableOpacity';

/**
 * useColors hook mock
 * Returns mock color values for testing
 */
const useColors = () => ({
  background: '#ffffff',
  foreground: '#000000',
  primary: '#3b82f6',
  secondary: '#64748b',
  accent: '#8b5cf6',
  destructive: '#ef4444',
  muted: '#6b7280',
  border: '#e5e7eb',
  card: '#ffffff',
});

/**
 * createConfig mock
 * Returns a configuration object for NativeWind
 */
const createConfig = (config = {}) => ({
  ...config,
  darkMode: 'class',
});

/**
 * StyledProvider mock
 * Simple context provider passthrough
 */
const StyledProvider = ({ children }) => children;
StyledProvider.displayName = 'StyledProvider';

// Reset color scheme helper for tests
const resetColorScheme = () => {
  colorSchemeState.current = 'light';
};

// Export all mock utilities
module.exports = {
  // Core hooks
  useColorScheme,
  useColors,
  
  // Component utilities
  cssInterop,
  styled,
  
  // Pre-styled components
  View,
  Text,
  Image,
  ScrollView,
  FlatList,
  TouchableOpacity,
  
  // Configuration
  createConfig,
  StyledProvider,
  
  // Test helpers
  resetColorScheme,
  
  // Default export for compatibility
  default: {
    useColorScheme,
    cssInterop,
    styled,
    createConfig,
  },
};
