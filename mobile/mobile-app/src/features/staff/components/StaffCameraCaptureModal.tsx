import React, { useEffect, useRef, useState } from 'react';
import { View, Modal, Pressable, Image, ActivityIndicator, Platform } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import {
  CameraOff,
  RefreshCcw,
  SwitchCamera,
  X,
  Check,
  Zap,
  ZapOff,
  ImagePlus,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import type { StaffPhotoFile } from '../services/staffService';

interface StaffCameraCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onCaptured: (photo: StaffPhotoFile) => void;
  /** Header text; defaults to "Staff Photo". */
  title?: string;
  /** Guidance shown under the face frame. */
  hintText?: string;
  /** Show a button to pick an existing photo from the library. */
  allowGallery?: boolean;
}

// Square, modest resolution: plenty for recognising a face, and always far below the 2 MB server limit.
const OUTPUT_SIZE = 720;
const OUTPUT_QUALITY = 0.75;

// The viewfinder is always a black stage, so its controls stay white in both themes.
const ON_CAMERA = '#ffffff';

/**
 * Live in-app camera for staff photos (native and web). The person is framed in a face guide, the photo
 * is taken with one tap, previewed, and only then accepted. The result is centre-cropped to a square and
 * compressed on the device before upload.
 */
export const StaffCameraCaptureModal: React.FC<StaffCameraCaptureModalProps> = ({
  visible,
  onClose,
  onCaptured,
  title,
  hintText,
  allowGallery = true,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [preview, setPreview] = useState<{ uri: string; width: number; height: number } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setPreview(null);
      setError(null);
      setCameraReady(false);
      setCapturing(false);
      setSaving(false);
      setFacing('front');
      setTorchOn(false);
    }
  }, [visible]);

  const handlePickFromGallery = async () => {
    try {
      setError(null);
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        const asset = res.assets[0];
        setPreview({
          uri: asset.uri,
          width: asset.width || OUTPUT_SIZE,
          height: asset.height || OUTPUT_SIZE,
        });
      }
    } catch {
      setError(t('staff_photo_gallery_failed', 'Could not open photo library.'));
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setError(null);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (!pic?.uri) throw new Error('No image returned');
      setPreview({ uri: pic.uri, width: pic.width, height: pic.height });
    } catch {
      setError(t('staff_photo_capture_failed', 'Could not take the photo. Please try again.'));
    } finally {
      setCapturing(false);
    }
  };

  const handleUse = async () => {
    if (!preview) return;
    setSaving(true);
    setError(null);
    try {
      const { uri, width, height } = preview;
      const side = Math.min(width || OUTPUT_SIZE, height || OUTPUT_SIZE);
      const actions: ImageManipulator.Action[] = [];
      if (width && height) {
        actions.push({
          crop: {
            originX: Math.round((width - side) / 2),
            originY: Math.round((height - side) / 2),
            width: side,
            height: side,
          },
        });
      }
      actions.push({ resize: { width: Math.min(OUTPUT_SIZE, side) } });
      const result = await ImageManipulator.manipulateAsync(uri, actions, {
        compress: OUTPUT_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      onCaptured({ uri: result.uri, name: `staff_${Date.now()}.jpg`, type: 'image/jpeg' });
      onClose();
    } catch {
      setError(t('staff_photo_process_failed', 'Could not prepare the photo. Please retake it.'));
    } finally {
      setSaving(false);
    }
  };

  const renderBody = () => {
    if (!permission) {
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={ON_CAMERA} />
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-white/10">
            <CameraOff size={28} color={ON_CAMERA} />
          </View>
          <Text className="text-center font-bold text-lg tracking-tight text-white">
            {t('camera_access_required', 'Camera Access Needed')}
          </Text>
          <Text className="max-w-xs text-center font-medium text-xs text-white/70">
            {t(
              'staff_photo_camera_hint',
              'Allow camera access to take a photo of the staff member.'
            )}
          </Text>
          <Button variant="default" size="sm" onPress={requestPermission} className="mt-2 px-6">
            {t('continue', 'Continue')}
          </Button>
        </View>
      );
    }

    if (preview) {
      return (
        <View className="flex-1 bg-black">
          <Image
            accessible
            accessibilityLabel="Captured staff photo"
            source={{ uri: preview.uri }}
            style={{ flex: 1 }}
            resizeMode="contain"
          />
        </View>
      );
    }

    return (
      <View className="flex-1 bg-black">
        <CameraView
          ref={cameraRef}
          facing={facing}
          enableTorch={torchOn}
          onCameraReady={() => setCameraReady(true)}
          style={{ flex: 1 }}
        />
        {/* Face guide: keep the face inside the oval (the saved photo is cropped to the centre square). */}
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View
            style={{
              width: '68%',
              aspectRatio: 0.78,
              borderRadius: 999,
              borderWidth: 3,
              borderColor: 'rgba(255,255,255,0.85)',
              borderStyle: 'dashed',
            }}
          />
          <Text className="mt-4 px-6 text-center font-semibold text-xs text-white/90">
            {hintText ||
              t('staff_photo_frame_hint', 'Centre the face in the oval, with good light')}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <Modal
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View className="flex-1 bg-black">
        {/* Top bar */}
        <View
          className="z-10 flex-row items-center justify-between px-4 pb-3"
          style={{ paddingTop: Math.max(insets.top, 12) + 8 }}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('close', 'Close')}
            className="h-touch w-touch items-center justify-center rounded-full bg-white/15 active:opacity-70">
            <X size={20} color={ON_CAMERA} />
          </Pressable>
          <Text accessibilityRole="header" className="font-bold text-base text-white">
            {title || t('staff_photo', 'Staff Photo')}
          </Text>
          {!preview && permission?.granted ? (
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => setTorchOn((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={t('toggle_flash', 'Toggle flash')}
                accessibilityState={{ selected: torchOn }}
                className={`h-touch w-touch items-center justify-center rounded-full active:opacity-70 ${torchOn ? 'bg-amber-400' : 'bg-white/15'}`}>
                {torchOn ? (
                  <Zap size={18} color="#000000" />
                ) : (
                  <ZapOff size={18} color={ON_CAMERA} />
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  // iOS reports onCameraReady only once per mounted view, not again after a lens switch.
                  if (Platform.OS !== 'ios') setCameraReady(false);
                  setTorchOn(false);
                  setFacing((f) => (f === 'front' ? 'back' : 'front'));
                }}
                accessibilityRole="button"
                accessibilityLabel={t('switch_camera', 'Switch camera')}
                className="h-touch w-touch items-center justify-center rounded-full bg-white/15 active:opacity-70">
                <SwitchCamera size={20} color={ON_CAMERA} />
              </Pressable>
            </View>
          ) : (
            <View className="h-touch w-touch" />
          )}
        </View>

        <View className="flex-1">{renderBody()}</View>

        {/* Controls */}
        <View
          className="items-center gap-3 bg-black px-6 pt-4"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}>
          {error ? (
            <Text
              accessibilityRole="alert"
              className="text-center font-medium text-xs text-red-400">
              {error}
            </Text>
          ) : null}

          {preview ? (
            <View className="w-full max-w-[520px] flex-row items-center gap-3 self-center">
              <Button
                variant="ghost"
                className="flex-1 border border-white/30 bg-white/10 active:bg-white/20"
                onPress={() => setPreview(null)}
                disabled={saving}>
                <RefreshCcw size={16} color={ON_CAMERA} />
                <Text className="font-bold text-sm text-white">{t('retake', 'Retake')}</Text>
              </Button>
              <Button variant="default" className="flex-1" onPress={handleUse} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Check size={16} color={colors.onPrimary} />
                )}
                <Text className="font-bold text-sm text-primary-foreground">
                  {saving ? t('saving', 'Saving...') : t('use_photo', 'Use Photo')}
                </Text>
              </Button>
            </View>
          ) : permission?.granted ? (
            <View className="w-full flex-row items-center justify-center gap-8">
              {allowGallery ? (
                <Pressable
                  onPress={handlePickFromGallery}
                  accessibilityRole="button"
                  accessibilityLabel={t('upload_from_gallery', 'Upload from gallery')}
                  className="h-touch w-touch items-center justify-center rounded-full bg-white/15 active:opacity-70">
                  <ImagePlus size={20} color={ON_CAMERA} />
                </Pressable>
              ) : (
                <View className="h-touch w-touch" />
              )}
              <Pressable
                onPress={handleCapture}
                disabled={!cameraReady || capturing}
                accessibilityRole="button"
                accessibilityLabel={t('take_photo', 'Take Photo')}
                style={{ opacity: !cameraReady || capturing ? 0.5 : 1 }}
                className="h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-4 border-white active:opacity-70">
                {capturing ? (
                  <ActivityIndicator color={ON_CAMERA} />
                ) : (
                  <View className="h-[3.5rem] w-[3.5rem] rounded-full bg-white" />
                )}
              </Pressable>
              <View className="h-touch w-touch" />
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};

export default StaffCameraCaptureModal;
