import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, TouchableOpacity, Image, Alert, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Camera, Image as ImageIcon, RefreshCcw, Trash2, CheckCircle2 } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { prepareImageForUpload, type UploadableImage } from '@/src/utils/imageUpload';
import { useTranslation } from '@/src/utils/i18n';
import visitorFaceService from '../../services/visitorFaceService';
import { VisitorCameraCaptureModal } from './VisitorCameraCaptureModal';

export interface VisitorPhotoFile extends UploadableImage {
  file?: any;
}

export interface VisitorPhotoCaptureProps {
  photo: VisitorPhotoFile | null;
  onChange: (photo: VisitorPhotoFile | null) => void;
  disabled?: boolean;
  validateFaceOnPick?: boolean;
  /** Replaces the heading and the camera button's text. */
  label?: string;
  takeLabel?: string;
}

export const VisitorPhotoCapture: React.FC<VisitorPhotoCaptureProps> = ({
  photo,
  onChange,
  disabled = false,
  validateFaceOnPick = false,
  label,
  takeLabel,
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const acceptPreparedPhoto = async (prepared: VisitorPhotoFile) => {
    if (!validateFaceOnPick) {
      setValidationError(null);
      onChange(prepared);
      return;
    }
    setLoading(true);
    setValidationError(null);
    try {
      await visitorFaceService.validatePhoto(prepared);
      onChange(prepared);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        t('face_validation_failed', 'Could not detect a clear face in this photo. Please try again.');
      setValidationError(msg);
      onChange(null);
    } finally {
      setLoading(false);
    }
  };

  const processAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    try {
      setLoading(true);
      setValidationError(null);
      const prepared = await prepareImageForUpload(asset, {
        maxDimension: 960,
        quality: 0.75,
        prefix: 'visitor_live',
      });
      await acceptPreparedPhoto(prepared);
    } catch (err: any) {
      Alert.alert(t('error', 'Error'), t('photo_process_failed', 'Could not process photo. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleTakePhoto = () => {
    if (disabled || loading) return;

    // Launch the full-screen live in-app camera viewfinder directly (both native & web)
    setCameraModalOpen(true);
  };

  const handlePickFromGallery = async () => {
    if (disabled || loading) return;
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            t('permission_needed', 'Permission Required'),
            t('photos_perm_desc_gate', 'Photo library permission is required to select a visitor photo.')
          );
          return;
        }
        if (!(await confirmPickerDisclosure('photo'))) return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });

      if (!result.canceled && result.assets?.[0]) {
        await processAsset(result.assets[0]);
      }
    } catch (err: any) {
      console.error('[VisitorPhotoCapture] launchImageLibrary error:', err);
      Alert.alert(t('error', 'Error'), t('gallery_open_failed', 'Unable to open gallery.'));
    }
  };

  const handleRemove = () => {
    onChange(null);
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-foreground">
          {label ?? t('visitor_photo_label', 'Visitor Live Photo (Real-Time)')}
        </Text>
        {photo && (
          <StatusBadge
            label={t('photo_attached', 'Live Photo Attached')}
            variant="success"
            size="sm"
            dot
          />
        )}
      </View>

      {photo?.uri ? (
        <View className="p-3 bg-muted rounded-2xl flex-row items-center gap-3">
          <Image
            accessible accessibilityLabel="Visitor photo"
            source={{ uri: photo.uri }}
            className="w-20 h-20 rounded-xl bg-card"
            resizeMode="cover"
          />

          <View className="flex-1 min-w-0 gap-2">
            <View className="flex-row items-center gap-2">
              <Icon as={CheckCircle2} size={16} className="text-success shrink-0" />
              <Text className="flex-1 text-xs font-bold text-foreground" numberOfLines={1}>
                {photo.name || t('live_photo_ready', 'Live Gate Photo Ready')}
              </Text>
            </View>
            <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {t('photo_sent_resident_notice', 'This photo will be delivered in real time to the resident for visual verification.')}
            </Text>

            <View className="flex-row items-center gap-2 mt-1">
              <TouchableOpacity
                onPress={handleTakePhoto}
                disabled={disabled || loading}
                activeOpacity={0.7}
                hitSlop={6}
                className="min-h-[2.25rem] flex-row items-center gap-2 px-3 rounded-lg bg-card border border-border"
                accessibilityRole="button"
                accessibilityLabel="Retake Photo"
              >
                <Icon as={RefreshCcw} size={13} className="text-foreground" />
                <Text className="text-2xs font-bold text-foreground">{t('retake', 'Retake')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleRemove}
                disabled={disabled || loading}
                activeOpacity={0.7}
                hitSlop={6}
                className="min-h-[2.25rem] flex-row items-center gap-2 px-3 rounded-lg bg-danger-soft border border-danger/20"
                accessibilityRole="button"
                accessibilityLabel="Remove Photo"
              >
                <Icon as={Trash2} size={13} className="text-danger" />
                <Text className="text-2xs font-bold text-danger">{t('remove', 'Remove')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : (
        <View className="border border-dashed border-input rounded-2xl p-4 bg-card items-center justify-center gap-2">
          <TouchableOpacity
            onPress={handleTakePhoto}
            disabled={disabled || loading}
            activeOpacity={0.75}
            className="w-full min-h-control flex-row items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary/10 border border-primary/25"
            accessibilityRole="button"
            accessibilityLabel="Capture Visitor Photo with Live Camera"
          >
            <Icon as={Camera} size={18} className="text-primary-ink" />
            <Text className="text-sm font-bold text-primary-ink">
              {takeLabel ?? t('take_live_visitor_photo', 'Take Live Photo at Gate')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePickFromGallery}
            disabled={disabled || loading}
            activeOpacity={0.7}
            className="min-h-touch flex-row items-center gap-2 px-2"
            accessibilityRole="button"
            accessibilityLabel="Choose from Gallery"
          >
            <Icon as={ImageIcon} size={14} className="text-muted-foreground" />
            <Text className="text-xs font-medium text-muted-foreground">
              {t('choose_from_gallery', 'Or choose from photo library')}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Live in-app camera viewfinder modal */}
      <VisitorCameraCaptureModal
        visible={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptured={(captured) => {
          void acceptPreparedPhoto(captured);
        }}
      />

      {validationError ? (
        <View className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/25">
          <Text className="text-xs font-medium text-destructive">{validationError}</Text>
        </View>
      ) : null}
    </View>
  );
};

export default VisitorPhotoCapture;
