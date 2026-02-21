/**
 * DescriptionRow Component
 *
 * A row component for entering transaction descriptions/notes.
 * Includes camera icon for attaching receipt images via image picker.
 */

import React, { memo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  Platform,
} from 'react-native';
import { Camera, Image as ImageIcon, X, FileText } from 'lucide-react-native';
import { cn } from '@/shared/utils';
import { Icon } from '@/components/ui/icon';
import type { ImageInfo } from '../../hooks/useImagePicker';

export interface DescriptionRowProps {
  /** Current description text */
  value: string;
  /** Callback when description changes */
  onChangeText: (text: string) => void;
  /** Attached receipt image */
  receiptImage?: ImageInfo | null;
  /** Callback to pick image from camera */
  onPickFromCamera: () => void;
  /** Callback to pick image from gallery */
  onPickFromGallery: () => void;
  /** Callback to remove attached image */
  onRemoveImage: () => void;
  /** Whether image picker is loading */
  isImageLoading?: boolean;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Custom container class name */
  containerClassName?: string;
  /** Label for the field */
  label?: string;
  /** Maximum character limit */
  maxLength?: number;
  /** Number of lines for text input */
  numberOfLines?: number;
}

function DescriptionRowComponent({
  value,
  onChangeText,
  receiptImage,
  onPickFromCamera,
  onPickFromGallery,
  onRemoveImage,
  isImageLoading = false,
  disabled = false,
  placeholder = 'Add a note or description...',
  containerClassName,
  label = 'Note',
  maxLength = 500,
  numberOfLines = 2,
}: DescriptionRowProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [showImageOptions, setShowImageOptions] = useState(false);

  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  const toggleImageOptions = useCallback(() => {
    setShowImageOptions((prev) => !prev);
  }, []);

  const handlePickFromCamera = useCallback(() => {
    setShowImageOptions(false);
    onPickFromCamera();
  }, [onPickFromCamera]);

  const handlePickFromGallery = useCallback(() => {
    setShowImageOptions(false);
    onPickFromGallery();
  }, [onPickFromGallery]);

  const characterCount = value.length;
  const isNearLimit = characterCount > maxLength * 0.8;

  return (
    <View className={cn('bg-card rounded-xl border border-border/50', containerClassName)}>
      {/* Label */}
      <View className="px-4 pt-3 pb-1 flex-row items-center justify-between">
        <Text className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </Text>
        <Text
          className={cn(
            'text-xs',
            isNearLimit ? 'text-warning' : 'text-muted-foreground'
          )}
        >
          {characterCount}/{maxLength}
        </Text>
      </View>

      {/* Text Input Area */}
      <View className="px-4 py-2">
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          multiline
          numberOfLines={numberOfLines}
          maxLength={maxLength}
          editable={!disabled}
          className={cn(
            'text-base text-foreground min-h-[60px] py-2 placeholder:text-muted-foreground/50',
            'text-left',
            Platform.OS === 'ios' ? 'leading-6' : ''
          )}
          style={{ textAlignVertical: 'top' }}
        />
      </View>

      {/* Attached Image Preview */}
      {receiptImage && (
        <View className="px-4 pb-3">
          <View className="relative rounded-lg overflow-hidden border border-border/50">
            <Image
              source={{ uri: receiptImage.uri }}
              className="w-full h-32"
              resizeMode="cover"
            />
            {/* Remove Image Button */}
            <Pressable
              onPress={onRemoveImage}
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 items-center justify-center"
            >
              <Icon as={X} size={16} className="text-white" />
            </Pressable>
            {/* Image Info */}
            <View className="absolute bottom-0 left-0 right-0 bg-black/40 px-2 py-1">
              <Text className="text-xs text-white" numberOfLines={1}>
                {receiptImage.fileName || 'Receipt'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Action Buttons */}
      <View className="flex-row items-center justify-between px-4 pb-3 pt-1 border-t border-border/30">
        <View className="flex-row items-center gap-2">
          {/* Camera Button */}
          <Pressable
            onPress={handlePickFromCamera}
            disabled={disabled || isImageLoading}
            className={cn(
              'flex-row items-center gap-1.5 px-3 py-2 rounded-lg',
              'bg-secondary active:bg-secondary/80',
              (disabled || isImageLoading) && 'opacity-50'
            )}
          >
            <Icon as={Camera} size={16} className="text-foreground" />
            <Text className="text-sm text-foreground">Camera</Text>
          </Pressable>

          {/* Gallery Button */}
          <Pressable
            onPress={handlePickFromGallery}
            disabled={disabled || isImageLoading}
            className={cn(
              'flex-row items-center gap-1.5 px-3 py-2 rounded-lg',
              'bg-secondary active:bg-secondary/80',
              (disabled || isImageLoading) && 'opacity-50'
            )}
          >
            <Icon as={ImageIcon} size={16} className="text-foreground" />
            <Text className="text-sm text-foreground">Gallery</Text>
          </Pressable>
        </View>

        {/* Loading Indicator */}
        {isImageLoading && (
          <Text className="text-xs text-muted-foreground">Loading...</Text>
        )}
      </View>
    </View>
  );
}

export const DescriptionRow = memo(DescriptionRowComponent);
