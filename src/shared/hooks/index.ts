/**
 * Shared Hooks
 * 
 * Reusable React hooks for common functionality across the app.
 * These hooks are framework-agnostic and can be used in any feature.
 */

export { useAsync } from './useAsync';
export { useDebounce } from './useDebounce';
export { useLocalStorage } from './useLocalStorage';

// Feature hooks (imported from feature modules for convenience)
export { useDateTimePicker } from '@/features/personal/hooks/useDateTimePicker';
export type { UseDateTimePickerReturn } from '@/features/personal/hooks/useDateTimePicker';

export { useImagePicker } from '@/features/personal/hooks/useImagePicker';
export type { ImageInfo, UseImagePickerReturn } from '@/features/personal/hooks/useImagePicker';
