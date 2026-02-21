/**
 * useImagePicker Hook
 *
 * Manages image picking from camera or gallery for receipt attachments.
 * Uses expo-image-picker for cross-platform image selection.
 */

import { useState, useCallback } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { formatFileSize } from '@/shared/utils/formatters';

export interface ImageInfo {
  /** Local URI of the selected image */
  uri: string;
  /** Image width in pixels */
  width: number;
  /** Image height in pixels */
  height: number;
  /** File size in bytes (if available) */
  fileSize?: number;
  /** MIME type of the image */
  mimeType?: string;
  /** File name */
  fileName?: string;
}

export interface UseImagePickerReturn {
  /** Currently selected image (null if none selected) */
  image: ImageInfo | null;
  /** Whether an image is currently selected */
  hasImage: boolean;
  /** Whether the picker is currently loading */
  isLoading: boolean;
  /** Error message if picker failed */
  error: string | null;
  /** Open camera to take a new photo */
  pickFromCamera: () => Promise<void>;
  /** Open gallery to select an existing photo */
  pickFromGallery: () => Promise<void>;
  /** Show action sheet to choose between camera/gallery */
  showImagePickerOptions: () => Promise<void>;
  /** Remove the currently selected image */
  removeImage: () => void;
  /** Clear any error state */
  clearError: () => void;
}

/**
 * Hook for managing image picking from camera or gallery
 *
 * @param options - Configuration options
 * @param options.allowsEditing - Allow editing after selection (default: true)
 * @param options.aspect - Aspect ratio for cropping [width, height]
 * @param options.quality - Image quality 0-1 (default: 0.8)
 * @param options.maxWidth - Maximum width for resizing
 * @param options.maxHeight - Maximum height for resizing
 *
 * @example
 * ```tsx
 * const {
 *   image,
 *   hasImage,
 *   pickFromCamera,
 *   pickFromGallery,
 *   removeImage,
 * } = useImagePicker();
 *
 * return (
 *   <View>
 *     {hasImage ? (
 *       <Image source={{ uri: image.uri }} />
 *       <Button onPress={removeImage}>Remove</Button>
 *     ) : (
 *       <Button onPress={pickFromGallery}>Add Receipt</Button>
 *     )}
 *   </View>
 * );
 * ```
 */
export function useImagePicker(options?: {
  allowsEditing?: boolean;
  aspect?: [number, number];
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
}): UseImagePickerReturn {
  const {
    allowsEditing = true,
    aspect = [4, 3],
    quality = 0.8,
    maxWidth = 1920,
    maxHeight = 1080,
  } = options || {};

  const [image, setImage] = useState<ImageInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasImage = image !== null;

  const convertToImageInfo = useCallback(
    async (result: ImagePicker.ImagePickerResult): Promise<ImageInfo | null> => {
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];

        // Get file info for additional metadata
        let fileSize = asset.fileSize;
        let fileName = asset.fileName;

        if (!fileSize && asset.uri) {
          try {
            const fileInfo = await FileSystem.getInfoAsync(asset.uri);
            if (fileInfo.exists && !fileInfo.isDirectory) {
              fileSize = fileInfo.size;
            }
          } catch {
            // Ignore file system errors
          }
        }

        return {
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          fileSize,
          mimeType: asset.mimeType,
          fileName: fileName || `receipt_${Date.now()}.jpg`,
        };
      }
      return null;
    },
    []
  );

  const pickFromCamera = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();

      if (status !== 'granted') {
        setError('Camera permission is required to take photos');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing,
        aspect,
        quality,
      });

      const imageInfo = await convertToImageInfo(result);
      if (imageInfo) {
        setImage(imageInfo);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to capture image';
      setError(errorMessage);
      console.error('[useImagePicker] Camera error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [allowsEditing, aspect, quality, convertToImageInfo]);

  const pickFromGallery = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Request media library permissions
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        setError('Photo library permission is required to select photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing,
        aspect,
        quality,
      });

      const imageInfo = await convertToImageInfo(result);
      if (imageInfo) {
        setImage(imageInfo);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to pick image';
      setError(errorMessage);
      console.error('[useImagePicker] Gallery error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [allowsEditing, aspect, quality, convertToImageInfo]);

  const showImagePickerOptions = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Check both permissions first
      const [cameraStatus, libraryStatus] = await Promise.all([
        ImagePicker.requestCameraPermissionsAsync(),
        ImagePicker.requestMediaLibraryPermissionsAsync(),
      ]);

      // For simplicity, default to gallery if available
      // In a real app, you'd show an action sheet with options
      if (libraryStatus.status === 'granted') {
        await pickFromGallery();
      } else if (cameraStatus.status === 'granted') {
        await pickFromCamera();
      } else {
        setError('Photo library or camera permission is required');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to pick image';
      setError(errorMessage);
      console.error('[useImagePicker] Options error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [pickFromGallery, pickFromCamera]);

  const removeImage = useCallback(() => {
    setImage(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    image,
    hasImage,
    isLoading,
    error,
    pickFromCamera,
    pickFromGallery,
    showImagePickerOptions,
    removeImage,
    clearError,
  };
}
