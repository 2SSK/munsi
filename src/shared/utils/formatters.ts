/**
 * Formatting Utilities
 * 
 * Provides consistent formatting for common data types.
 * All formatters are locale-aware and support internationalization.
 */

/**
 * Format number as currency
 * 
 * @param amount - Numeric amount to format
 * @param currency - ISO currency code (default: 'INR')
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatCurrency(1234.56) // '₹1,234.56'
 * formatCurrency(1234.56, 'EUR', 'de-DE') // '1.234,56 €'
 */
export function formatCurrency(
  amount: number,
  currency: string = 'INR',
  locale: string = 'en-US'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch (error) {
    // Fallback if locale/currency not supported
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Format number as compact currency (e.g. ₹1.2K, ₹3.5M)
 * 
 * @param amount - Numeric amount to format
 * @param currency - ISO currency code (default: 'INR')
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatCurrencyCompact(1234) // '₹1.2K'
 * formatCurrencyCompact(1234567) // '₹1.2M'
 */
export function formatCurrencyCompact(
  amount: number,
  currency: string = 'INR',
  locale: string = 'en-US'
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  } catch (error) {
    // Fallback if locale/currency not supported
    return `${currency} ${amount.toFixed(1)}`;
  }
}

/**
 * Format number with thousands separators
 * 
 * @param num - Number to format
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatNumber(1234567) // '1,234,567'
 * formatNumber(1234567.89, 'de-DE') // '1.234.567,89'
 */
export function formatNumber(num: number, locale: string = 'en-US'): string {
  return new Intl.NumberFormat(locale).format(num);
}

/**
 * Format number as percentage
 * 
 * @param value - Number to format (0.15 = 15%)
 * @param decimals - Number of decimal places (default: 1)
 * 
 * @example
 * formatPercentage(0.1567) // '15.7%'
 * formatPercentage(0.1567, 2) // '15.67%'
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

/**
 * Format date
 * 
 * @param date - Date to format (Date object or ISO string)
 * @param format - Format style ('short', 'medium', 'long', 'full')
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatDate(new Date()) // 'Jan 15, 2024'
 * formatDate('2024-01-15', 'long') // 'January 15, 2024'
 */
export function formatDate(
  date: Date | string,
  format: 'short' | 'medium' | 'long' | 'full' = 'medium',
  locale: string = 'en-US'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  const formatOptions: Record<string, Intl.DateTimeFormatOptions> = {
    short: { year: 'numeric', month: 'numeric', day: 'numeric' },
    medium: { year: 'numeric', month: 'short', day: 'numeric' },
    long: { year: 'numeric', month: 'long', day: 'numeric' },
    full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  };
  
  const options = formatOptions[format];

  return new Intl.DateTimeFormat(locale, options).format(dateObj);
}

/**
 * Format date and time
 * 
 * @param date - Date to format (Date object or ISO string)
 * @param includeSeconds - Include seconds (default: false)
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatDateTime(new Date()) // 'Jan 15, 2024, 3:45 PM'
 * formatDateTime(new Date(), true) // 'Jan 15, 2024, 3:45:30 PM'
 */
export function formatDateTime(
  date: Date | string,
  includeSeconds: boolean = false,
  locale: string = 'en-US'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: includeSeconds ? 'numeric' : undefined,
  }).format(dateObj);
}

/**
 * Format time only
 * 
 * @param date - Date to format (Date object or ISO string)
 * @param includeSeconds - Include seconds (default: false)
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatTime(new Date()) // '3:45 PM'
 * formatTime(new Date(), true) // '3:45:30 PM'
 */
export function formatTime(
  date: Date | string,
  includeSeconds: boolean = false,
  locale: string = 'en-US'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: 'numeric',
    second: includeSeconds ? 'numeric' : undefined,
  }).format(dateObj);
}

/**
 * Format relative time (e.g., "2 hours ago")
 * 
 * @param date - Date to format (Date object or ISO string)
 * @param locale - Locale string (default: 'en-US')
 * 
 * @example
 * formatRelativeTime(new Date(Date.now() - 3600000)) // '1 hour ago'
 * formatRelativeTime(new Date(Date.now() + 86400000)) // 'in 1 day'
 */
export function formatRelativeTime(
  date: Date | string,
  locale: string = 'en-US'
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);
  
  // Less than 1 minute
  if (Math.abs(diffInSeconds) < 60) {
    return 'just now';
  }
  
  // Use Intl.RelativeTimeFormat for proper localization
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  
  for (const [unit, secondsInUnit] of units) {
    const value = Math.floor(diffInSeconds / secondsInUnit);
    if (Math.abs(value) >= 1) {
      return rtf.format(-value, unit);
    }
  }
  
  return 'just now';
}

/**
 * Format file size
 * 
 * @param bytes - File size in bytes
 * @param decimals - Number of decimal places (default: 2)
 * 
 * @example
 * formatFileSize(1024) // '1.00 KB'
 * formatFileSize(1536000) // '1.46 MB'
 */
export function formatFileSize(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Truncate text with ellipsis
 * 
 * @param text - Text to truncate
 * @param maxLength - Maximum length before truncation
 * @param suffix - Suffix to append (default: '...')
 * 
 * @example
 * truncateText('Hello World', 8) // 'Hello...'
 * truncateText('Hello World', 8, '…') // 'Hello…'
 */
export function truncateText(
  text: string,
  maxLength: number,
  suffix: string = '...'
): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - suffix.length) + suffix;
}

/**
 * Format phone number (US format)
 * 
 * @param phone - Phone number string (digits only or with formatting)
 * 
 * @example
 * formatPhoneNumber('1234567890') // '(123) 456-7890'
 * formatPhoneNumber('123-456-7890') // '(123) 456-7890'
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
  
  if (match) {
    return `(${match[1]}) ${match[2]}-${match[3]}`;
  }
  
  return phone;
}
