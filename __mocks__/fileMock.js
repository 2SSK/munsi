/**
 * File Mock
 * 
 * Mock for static asset imports (images, fonts, etc.)
 * Returns a test-friendly object that represents the file.
 * 
 * Usage:
 * import logo from './logo.png';
 * // logo = { testUri: '/path/to/logo.png' }
 */

module.exports = {
  testUri: 'test-file-stub',
  uri: 'test-file-uri',
  width: 100,
  height: 100,
  scale: 1,
};
