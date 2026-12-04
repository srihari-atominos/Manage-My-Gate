import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { UploadCloud, File as FileIcon, X } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { ImagePreview } from '../common/ImagePreview';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';

export interface FileInfo {
  name: string;
  uri: string;
  type: 'image' | 'document' | 'other';
}

export interface FileUploadFieldProps {
  label?: string;
  files: FileInfo[];
  onUploadPress: () => void;
  onRemoveFile: (index: number) => void;
  maxFiles?: number;
  className?: string;
}

export const FileUploadField = ({
  label,
  files,
  onUploadPress,
  onRemoveFile,
  maxFiles = 1,
  className,
}: FileUploadFieldProps) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();

  return (
    <View className={cn('w-full', className)}>
      {Boolean(label) && (
        <Text className="mb-1.5 font-sans text-xs font-semibold text-foreground">
          {translateText(label || '')}
        </Text>
      )}

      {files.length < maxFiles && (
        <Pressable
          onPress={onUploadPress}
          className="mb-3 items-center justify-center rounded-2xl border-[1.5px] border-dashed border-input bg-card px-4 py-6 active:bg-muted"
          accessibilityRole="button"
        >
          <View className="mb-2.5 h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <UploadCloud size={20} color={colors.primary} />
          </View>
          <Text className="font-sans text-sm font-semibold text-primary-ink">
            {t('tap_to_select_file', 'Tap to select file')}
          </Text>
          <Text className="mt-1 font-sans text-xs text-muted-foreground">
            {t('supports_formats_file', 'Supports PDF, JPG, PNG')}
          </Text>
        </Pressable>
      )}

      {files.length > 0 && (
        <View className="gap-2">
          {files.map((file, index) => (
            <View
              key={`${file.name}-${index}`}
              className="flex-row items-center justify-between rounded-xl border border-border/60 bg-card p-2.5"
            >
              <View className="min-w-0 flex-1 flex-row items-center">
                {file.type === 'image' ? (
                  // Conceptual reference rendering
                  <View className="me-3 h-10 w-10 overflow-hidden rounded-lg">
                    <ImagePreview altText="Conceptual uploaded file" source={{ uri: file.uri }} className="h-full w-full rounded-none border-0" />
                  </View>
                ) : (
                  <View className="me-3 h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <FileIcon size={20} color={colors.primary} />
                  </View>
                )}
                <View className="min-w-0 flex-1 pe-2">
                  <Text className="font-sans text-sm font-medium text-foreground" numberOfLines={1}>
                    {file.name}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => onRemoveFile(index)}
                className="h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-80"
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${file.name}`}
              >
                <X size={16} color={colors.mutedForeground} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};
