import React, { useEffect, useRef, useState } from 'react';
import { View, Modal, Pressable, Image, ActivityIndicator, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import { CameraOff, RefreshCcw, SwitchCamera, X, Check, Camera } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { brand } from '@/lib/theme/tokens';
import type { VisitorPhotoFile } from './VisitorPhotoCapture';

interface VisitorCameraCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onCaptured: (photo: VisitorPhotoFile) => void;
  /** An ID card gets a wide frame and enough pixels to read the small print. */
  subject?: 'person' | 'card';
}

const OUTPUT_SIZE = 720;
const CARD_SIZE = 1280;
const OUTPUT_QUALITY = 0.75;

/**
 * Real-time live in-app camera capture for gate visitors.
 * Provides a live video viewfinder, framing guide, camera switcher (back/front),
 * shutter capture, and immediate photo preview with retake and accept options.
 */
export const VisitorCameraCaptureModal: React.FC<VisitorCameraCaptureModalProps> = ({
  visible,
  onClose,
  onCaptured,
  subject = 'person',
}) => {
  const isCard = subject === 'card';
  const outputSize = isCard ? CARD_SIZE : OUTPUT_SIZE;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [preview, setPreview] = useState<{ uri: string; width?: number; height?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setPreview(null);
      setError(null);
      setCameraReady(false);
      setCapturing(false);
      setSaving(false);
      setFacing('back');
    }
  }, [visible]);

  const handleCapture = async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setError(null);
    try {
      const pic = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: false,
      });
      if (!pic?.uri) throw new Error('No image returned');
      setPreview({ uri: pic.uri, width: pic.width, height: pic.height });
    } catch {
      setError(t('camera_capture_failed', 'Could not take photo. Please try again.'));
    } finally {
      setCapturing(false);
    }
  };

  const handleUsePhoto = async () => {
    if (!preview) return;
    setSaving(true);
    setError(null);
    try {
      const { uri, width, height } = preview;
      const side = Math.min(width || outputSize, height || outputSize);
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
      actions.push({ resize: { width: Math.min(outputSize, side) } });
      const result = await ImageManipulator.manipulateAsync(uri, actions, {
        compress: OUTPUT_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      });

      onCaptured({
        uri: result.uri,
        name: `visitor_${Date.now()}.jpg`,
        type: 'image/jpeg',
      });
      onClose();
    } catch {
      setError(t('photo_process_failed', 'Could not prepare the photo. Please retake it.'));
    } finally {
      setSaving(false);
    }
  };

  const renderBody = () => {
    if (!permission) {
      return (
        <View className="flex-1 items-center justify-center bg-black">
          <ActivityIndicator color="#ffffff" size="large" />
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View className="flex-1 items-center justify-center gap-3 px-8 bg-black">
          <View className="h-16 w-16 rounded-full bg-white/10 items-center justify-center">
            <CameraOff size={32} color="#ffffff" />
          </View>
          <Text className="text-white font-bold text-center text-base">
            {t('camera_access_required', 'Camera Access Needed')}
          </Text>
          <Text className="text-white/70 text-xs text-center max-w-xs">
            {t('visitor_camera_perm_hint', 'Allow camera access to capture visitor photos directly at the gate console.')}
          </Text>
          <Button variant="default" size="sm" onPress={requestPermission} className="mt-2 bg-primary">
            <Text className="text-primary-foreground font-bold text-xs">{t('grant_permission', 'Grant Permission')}</Text>
          </Button>
        </View>
      );
    }

    if (preview) {
      return (
        <View className="flex-1 bg-black">
          <Image accessible accessibilityLabel="Captured visitor photo" source={{ uri: preview.uri }} style={{ flex: 1 }} resizeMode="contain" />
        </View>
      );
    }

    return (
      <View className="flex-1 bg-black">
        <CameraView
          ref={cameraRef}
          facing={facing}
          onCameraReady={() => setCameraReady(true)}
          onMountError={(err) => {
            console.error('[VisitorCameraCaptureModal] onMountError:', err);
            setError(t('camera_mount_error', 'Could not start camera stream. Please verify camera permissions.'));
          }}
          style={{ flex: 1 }}
        />

        {/* Framing Guide Overlay */}
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View
            style={{
              width: isCard ? '90%' : '74%',
              aspectRatio: isCard ? 1.58 : 0.85,
              borderRadius: 24,
              borderWidth: 2.5,
              borderColor: 'rgba(255,255,255,0.85)',
              borderStyle: 'dashed',
            }}
          />
          <Text className="text-white/90 text-xs font-semibold mt-4 px-6 text-center drop-shadow-md">
            {isCard ? t('gate_frame_card', 'Fit the card inside the frame') : t('frame_visitor_hint', 'Frame visitor within the guide')}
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
      statusBarTranslucent
    >
      <View className="flex-1 bg-black">
        {/* Top Header Bar */}
        <View className="flex-row items-center justify-between px-4 pb-3 z-10 bg-black/40" style={{ paddingTop: Math.max(insets.top + 8, 24) }}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('close', 'Close')}
            className="h-11 w-11 rounded-full bg-white/20 items-center justify-center active:bg-white/30 min-h-[2.75rem] min-w-[2.75rem]"
          >
            <X size={20} color="#ffffff" />
          </Pressable>

          <Text className="text-white font-bold text-sm tracking-wide">
            {t('gate_live_camera', 'Gate Live Camera')}
          </Text>

          {!preview && permission?.granted ? (
            <Pressable
              onPress={() => {
                // iOS reports onCameraReady only once per mounted view, not again after a lens switch.
                if (Platform.OS !== 'ios') setCameraReady(false);
                setFacing((f) => (f === 'front' ? 'back' : 'front'));
              }}
              accessibilityRole="button"
              accessibilityLabel={t('switch_camera', 'Switch camera')}
              className="h-11 w-11 rounded-full bg-white/20 items-center justify-center active:bg-white/30 min-h-[2.75rem] min-w-[2.75rem]"
            >
              <SwitchCamera size={20} color="#ffffff" />
            </Pressable>
          ) : (
            <View className="h-10 w-10" />
          )}
        </View>

        {/* Camera Live Viewfinder or Preview */}
        {renderBody()}

        {/* Error Feedback */}
        {error ? (
          <View className="absolute bottom-24 inset-x-4 bg-destructive rounded-xl p-3 z-20 items-center">
            <Text className="text-white text-xs font-semibold">{error}</Text>
          </View>
        ) : null}

        {/* Bottom Shutter / Action Controls */}
        <View className="px-6 pt-4 bg-black/60 flex-row items-center justify-between z-10" style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
          {preview ? (
            <>
              <Pressable
                onPress={() => setPreview(null)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={t('retake', 'Retake')}
                className="flex-1 h-12 rounded-xl bg-white/20 items-center justify-center flex-row gap-2 me-2 active:bg-white/30"
              >
                <RefreshCcw size={18} color="#ffffff" />
                <Text className="text-white font-bold text-sm">{t('retake', 'Retake')}</Text>
              </Pressable>

              <Pressable
                onPress={handleUsePhoto}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={t('use_photo', 'Use Photo')}
                className="flex-1 h-12 rounded-xl bg-primary items-center justify-center flex-row gap-2 ms-2 active:opacity-90"
              >
                {saving ? (
                  <ActivityIndicator color={brand.navy} size="small" />
                ) : (
                  <>
                    <Check size={18} color={brand.navy} />
                    <Text className="text-primary-foreground font-bold text-sm">{t('use_photo', 'Use Photo')}</Text>
                  </>
                )}
              </Pressable>
            </>
          ) : (
            <View className="w-full items-center justify-center py-2">
              <Pressable
                onPress={handleCapture}
                disabled={!cameraReady || capturing || !permission?.granted}
                accessibilityRole="button"
                accessibilityLabel={t('take_photo', 'Take Photo')}
                className="h-20 w-20 rounded-full border-4 border-white items-center justify-center p-1 active:scale-95"
              >
                <View className="h-full w-full rounded-full bg-white items-center justify-center">
                  {capturing ? (
                    <ActivityIndicator color="#000000" size="small" />
                  ) : (
                    <Camera size={26} color="#000000" />
                  )}
                </View>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default VisitorCameraCaptureModal;
