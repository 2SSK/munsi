/**
 * Validation Utilities
 * 
 * Provides validation functions for common data types.
 * All validators return boolean values.
 */

/**
 * Email validation using RFC 5322 simplified pattern
 * 
 * @param email - Email address to validate
 * @returns true if valid email format
 * 
 * @example
 * isValidEmail('user@example.com') // true
 * isValidEmail('invalid.email') // false
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Phone number validation (international format)
 * Accepts various formats with optional country code
 * 
 * @param phone - Phone number to validate
 * @returns true if valid phone format
 * 
 * @example
 * isValidPhone('(123) 456-7890') // true
 * isValidPhone('+1-234-567-8900') // true
 * isValidPhone('123456') // false
 */
export function isValidPhone(phone: string): boolean {
  const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
}

/**
 * Check if string is not empty (after trimming whitespace)
 * 
 * @param value - String to check
 * @returns true if string has content
 * 
 * @example
 * isNotEmpty('hello') // true
 * isNotEmpty('   ') // false
 * isNotEmpty('') // false
 */
export function isNotEmpty(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value.trim().length > 0;
}

/**
 * URL validation
 * 
 * @param url - URL string to validate
 * @returns true if valid URL format
 * 
 * @example
 * isValidUrl('https://example.com') // true
 * isValidUrl('not a url') // false
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Password strength validation
 * Requires at least 8 characters, 1 uppercase, 1 lowercase, 1 number
 * 
 * @param password - Password to validate
 * @returns true if password meets requirements
 * 
 * @example
 * isStrongPassword('MyPass123') // true
 * isStrongPassword('weak') // false
 */
export function isStrongPassword(password: string): boolean {
  const minLength = password.length >= 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  
  return minLength && hasUpperCase && hasLowerCase && hasNumber;
}

/**
 * Credit card number validation using Luhn algorithm
 * 
 * @param cardNumber - Card number (with or without spaces/dashes)
 * @returns true if valid card number
 * 
 * @example
 * isValidCreditCard('4532015112830366') // true
 * isValidCreditCard('1234-5678-9012-3456') // false
 */
export function isValidCreditCard(cardNumber: string): boolean {
  const cleaned = cardNumber.replace(/[\s-]/g, '');
  
  if (!/^\d+$/.test(cleaned) || cleaned.length < 13 || cleaned.length > 19) {
    return false;
  }
  
  // Luhn algorithm
  let sum = 0;
  let isEven = false;
  
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned[i], 10);
    
    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    
    sum += digit;
    isEven = !isEven;
  }
  
  return sum % 10 === 0;
}

/**
 * Postal/ZIP code validation (US format)
 * 
 * @param zipCode - ZIP code to validate
 * @returns true if valid US ZIP code
 * 
 * @example
 * isValidZipCode('12345') // true
 * isValidZipCode('12345-6789') // true
 * isValidZipCode('ABCDE') // false
 */
export function isValidZipCode(zipCode: string): boolean {
  const zipRegex = /^\d{5}(-\d{4})?$/;
  return zipRegex.test(zipCode);
}

/**
 * Check if value is a positive number
 * 
 * @param value - Value to check
 * @returns true if positive number
 * 
 * @example
 * isPositiveNumber(5) // true
 * isPositiveNumber(-5) // false
 * isPositiveNumber(0) // false
 */
export function isPositiveNumber(value: number): boolean {
  return typeof value === 'number' && !isNaN(value) && value > 0;
}

/**
 * Check if value is within range (inclusive)
 * 
 * @param value - Value to check
 * @param min - Minimum value (inclusive)
 * @param max - Maximum value (inclusive)
 * @returns true if value is within range
 * 
 * @example
 * isInRange(5, 1, 10) // true
 * isInRange(15, 1, 10) // false
 */
export function isInRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

/**
 * Validate string length
 * 
 * @param value - String to validate
 * @param min - Minimum length (default: 0)
 * @param max - Maximum length (default: Infinity)
 * @returns true if length is valid
 * 
 * @example
 * isValidLength('hello', 3, 10) // true
 * isValidLength('hi', 3, 10) // false
 */
export function isValidLength(
  value: string,
  min: number = 0,
  max: number = Infinity
): boolean {
  const length = value.length;
  return length >= min && length <= max;
}

/**
 * Check if date is in the future
 * 
 * @param date - Date to check (Date object or ISO string)
 * @returns true if date is in the future
 * 
 * @example
 * isFutureDate(new Date(Date.now() + 86400000)) // true (tomorrow)
 * isFutureDate(new Date(Date.now() - 86400000)) // false (yesterday)
 */
export function isFutureDate(date: Date | string): boolean {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.getTime() > Date.now();
}

/**
 * Check if date is in the past
 * 
 * @param date - Date to check (Date object or ISO string)
 * @returns true if date is in the past
 * 
 * @example
 * isPastDate(new Date(Date.now() - 86400000)) // true (yesterday)
 * isPastDate(new Date(Date.now() + 86400000)) // false (tomorrow)
 */
export function isPastDate(date: Date | string): boolean {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.getTime() < Date.now();
}

/**
 * Check if string contains only alphanumeric characters
 * 
 * @param value - String to check
 * @returns true if alphanumeric only
 * 
 * @example
 * isAlphanumeric('abc123') // true
 * isAlphanumeric('abc-123') // false
 */
export function isAlphanumeric(value: string): boolean {
  return /^[a-zA-Z0-9]+$/.test(value);
}

/**
 * Check if string matches a pattern
 * 
 * @param value - String to test
 * @param pattern - Regular expression pattern
 * @returns true if string matches pattern
 * 
 * @example
 * matchesPattern('test123', /^test\d+$/) // true
 * matchesPattern('test', /^\d+$/) // false
 */
export function matchesPattern(value: string, pattern: RegExp): boolean {
  return pattern.test(value);
}
