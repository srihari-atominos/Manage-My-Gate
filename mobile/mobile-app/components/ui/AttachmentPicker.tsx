import * as React from 'react';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { View, Pressable, Alert, AlertButton, Platform, Image as RNImage } from 'react-native';
import { Image, FileText, X, Plus } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Text } from './text';
import { Icon } from './icon';
import { cn } from '../../lib/utils';
import apiClient from '../../src/services/apiClient';
import { prepareImageForUpload } from '../../src/utils/imageUpload';

export interface Attachment {
  uri?: string;
  url?: string;
  name?: string;
  filename?: string;
  type?: string;
  size?: number;
  file?: any;
}

export type AttachmentFile = Attachment;

export interface AttachmentPickerProps {
  attachments: Attachment[];
  onAdd: (files: Attachment[]) => void;
  onRemove: (index: number) => void;
  maxFiles?: number;
  accept?: 'images' | 'documents' | 'images-and-pdf' | 'all';
  className?: string;
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageFile(type?: string, name?: string): boolean {
  if (type && type.toLowerCase().startsWith('image')) return true;
  if (!name) return false;
  const ext = name.split('.').pop()?.toLowerCase();
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'svg'].includes(ext || '');
}

import { getImageUrl as getAbsoluteUrl } from '../../src/utils/imageUrl';

export const AttachmentPicker = React.forwardRef<React.ComponentRef<typeof View>, AttachmentPickerProps>(
  (
    {
      attachments = [],
      onAdd,
      onRemove,
      maxFiles = 5,
      accept = 'all',
      className,
      ...props
    },
    ref
  ) => {
    const isAtMax = attachments.length >= maxFiles;

    const handleAddPress = () => {
      if (isAtMax) return;

      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = maxFiles > 1;
        if (accept === 'images') {
          input.accept = 'image/*';
        } else if (accept === 'documents') {
          input.accept = '.pdf,.doc,.docx,.xls,.xlsx,.txt';
        } else if (accept === 'images-and-pdf') {
          input.accept = 'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf';
        } else {
          input.accept = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt';
        }
        
        input.onchange = (e: any) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            const fileList: any[] = [];
            const remainingSlots = maxFiles - attachments.length;
            const filesToSelect = Math.min(files.length, remainingSlots);

            for (let i = 0; i < filesToSelect; i++) {
              const file = files[i];
              const ext = file.name ? file.name.split('.').pop()?.toLowerCase() : '';
              if (accept === 'images-and-pdf' && !['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(ext || '')) {
                Alert.alert('Unsupported File', 'Only image files (JPG, PNG, WEBP) and PDF documents are allowed.');
                continue;
              }
              const fileObj = {
                uri: URL.createObjectURL(file),
                name: file.name,
                type: file.type,
                size: file.size,
                file: file, // Keep reference to raw File object for web uploading
                isRemote: false,
              };
              fileList.push(fileObj);
            }
            if (fileList.length > 0) {
              onAdd(fileList);
            }
          }
        };
        input.click();
        return;
      }

      const title = 'Add Attachment';
      const message = 'Choose an option to attach a file:';

      const handleSelect = async (optionName: string, isDoc: boolean) => {
        try {
          if (isDoc) {
            if (!(await confirmPickerDisclosure('document'))) return;
      const result = await DocumentPicker.getDocumentAsync({
              type: accept === 'images-and-pdf' ? 'application/pdf' : '*/*',
              multiple: maxFiles > 1,
            });
            if (!result.canceled && result.assets) {
              const newFiles = result.assets.slice(0, maxFiles - attachments.length).map(asset => ({
                uri: asset.uri,
                name: asset.name,
                type: asset.mimeType || 'application/octet-stream',
                size: asset.size,
                isRemote: false,
              }));
              onAdd(newFiles);
            }
          } else {
            let result;
            if (optionName === 'Take Photo') {
              const permission = await ImagePicker.requestCameraPermissionsAsync();
              if (permission.status !== 'granted') {
                Alert.alert('Permission needed', 'Camera permission is required to capture photos.');
                return;
              }
              result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.8,
              });
            } else {
              const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (permission.status !== 'granted') {
                Alert.alert('Permission needed', 'Photo library permission is required to select photos.');
                return;
              }
              if (!(await confirmPickerDisclosure('photo'))) return;
      result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsMultipleSelection: maxFiles > 1,
                quality: 0.8,
              });
            }
            
            if (!result.canceled && result.assets) {
              const newFiles = await Promise.all(result.assets.slice(0, maxFiles - attachments.length).map(async asset => ({
                ...(await prepareImageForUpload(asset, { prefix: 'photo' })),
                isRemote: false,
              })));
              onAdd(newFiles);
            }
          }
        } catch (error) {
          console.error('[AttachmentPicker] Error selecting file:', error);
          Alert.alert('Error', 'Failed to pick attachment');
        }
      };

      const buttons: AlertButton[] = [];

      if (accept === 'images' || accept === 'images-and-pdf' || accept === 'all') {
        buttons.push({
          text: 'Take Photo',
          onPress: () => handleSelect('Take Photo', false),
        });
        buttons.push({
          text: accept === 'images' ? 'Choose from Library' : 'Choose Photo',
          onPress: () => handleSelect('Choose Photo', false),
        });
      }

      if (accept === 'documents' || accept === 'images-and-pdf' || accept === 'all') {
        buttons.push({
          text: accept === 'images-and-pdf' ? 'Choose PDF Document' : 'Choose Document',
          onPress: () => handleSelect('Choose Document', true),
        });
      }

      buttons.push({ text: 'Cancel', style: 'cancel' });
      Alert.alert(title, message, buttons);
    };

    return (
      <View
        ref={ref}
        className={cn(
          'gap-2',
          className
        )}
        {...props}
      >
        {/* Attachment List */}
        {attachments.length > 0 && (
          <View className="gap-2">
            {attachments.map((file, index) => {
              const fileName = file.name || file.filename || 'Attachment';
              const fileType = file.type || '';
              const isImg = isImageFile(fileType, fileName);
              const formattedSize = formatFileSize(file.size);
              const resolvedUri = getAbsoluteUrl(file.uri || file.url);

              return (
                <View
                  key={`${resolvedUri}-${index}`}
                  className="flex-row items-center justify-between rounded-2xl bg-muted p-3"
                >
                  <View className="me-2 min-w-0 flex-1 flex-row items-center">
                    <View className="me-3 h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card">
                      {isImg && resolvedUri ? (
                        <RNImage
                          accessible accessibilityLabel="Attached file preview"
                          source={{ uri: resolvedUri }}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      ) : (
                        <Icon
                          as={FileText}
                          size={20}
                          className="text-primary"
                        />
                      )}
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text
                        className="text-sm font-semibold text-foreground"
                        numberOfLines={1}
                      >
                        {fileName}
                      </Text>
                      {formattedSize ? (
                        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                          {formattedSize}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <Pressable
                    onPress={() => onRemove(index)}
                    hitSlop={8}
                    className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card active:bg-danger-soft"
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${file.name}`}
                  >
                    <Icon as={X} size={16} className="text-muted-foreground" />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {/* Add Button or Max Reached Indicator */}
        {!isAtMax ? (
          <Pressable
            onPress={handleAddPress}
            className={cn(
              'min-h-[3.25rem] flex-row items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-input bg-card p-3 active:bg-muted',
              Platform.select({ web: 'cursor-pointer select-none transition-colors' })
            )}
            accessibilityRole="button"
            accessibilityLabel="Add attachment"
          >
            <Icon as={Plus} size={18} className="text-primary" />
            <Text className="text-sm font-semibold text-primary-ink">
              Add Attachment
            </Text>
          </Pressable>
        ) : (
          <View className="items-center justify-center p-2">
            <Text className="text-xs font-medium text-muted-foreground">
              {attachments.length}/{maxFiles} files (Maximum reached)
            </Text>
          </View>
        )}
      </View>
    );
  }
);

AttachmentPicker.displayName = 'AttachmentPicker';

export default AttachmentPicker;
