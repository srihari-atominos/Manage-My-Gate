import { Icon } from '@/components/ui/icon';
import React, { useEffect, useRef, useState } from 'react';
import { View, Modal, Pressable, ActivityIndicator, ScrollView, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  CameraOff,
  CheckCircle2,
  Image as ImageIcon,
  RefreshCcw,
  ScanFace,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { LightStrip } from '@/components/hardware/LightStrip';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useVisitorFace } from '../../hooks/useVisitorFace';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { useTranslation } from '@/src/utils/i18n';

interface VisitorFaceVerifyModalProps {
  visible: boolean;
  passId: string | null;
  visitorName?: string;
  onClose: () => void;
  onVerifiedAdmit: (faceVerificationToken?: string) => Promise<void>;
}

const MAX_VERIFY_DIMENSION = 960;
const OUTPUT_QUALITY = 0.78;

/**
 * Strictly 1-to-1 face verification modal for a single selected VisitorPass.
 */
export const VisitorFaceVerifyModal: React.FC<VisitorFaceVerifyModalProps> = ({
  visible,
  passId,
  visitorName,
  onClose,
  onVerifiedAdmit,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const defaultFacing: 'front' | 'back' = Platform.OS === 'web' ? 'front' : 'back';
  const [facing, setFacing] = useState<'front' | 'back'>(defaultFacing);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [admitError, setAdmitError] = useState<string | null>(null);

  const { verifying, error, verifyResult, verifyForPass, resetVerify, setError } = useVisitorFace();

  useEffect(() => {
    if (visible) {
      setFacing(defaultFacing);
      setTorchOn(false);
      setCameraReady(false);
      setCapturing(false);
      setAdmitting(false);
      setAdmitError(null);
      resetVerify();
    }
  }, [visible, resetVerify]);

  // A result view unmounts the camera; the next preview must report ready again before we capture.
  const hasResultView = Boolean(verifyResult);
  useEffect(() => {
    if (hasResultView) setCameraReady(false);
  }, [hasResultView]);

  const handleCaptureAndVerify = async () => {
    if (!passId || !cameraRef.current || !cameraReady || capturing || verifying) return;
    setCapturing(true);
    setError(null);
    setAdmitError(null);

    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.85, skipProcessing: false });
      if (!pic?.uri) throw new Error('No image captured');

      const prepared = await prepareImageForUpload(
        {
          uri: pic.uri,
          width: pic.width,
          height: pic.height,
          mimeType: 'image/jpeg',
          fileName: `visitor_gate_${Date.now()}.jpg`,
        },
        { maxDimension: MAX_VERIFY_DIMENSION, quality: OUTPUT_QUALITY, prefix: 'visitor_gate', base64: false }
      );

      await verifyForPass(passId, prepared);
    } catch (err: any) {
      setError((prev) => prev || err?.message || t('visitor_face_verify_failed', 'Could not verify visitor face.'));
    } finally {
      setCapturing(false);
    }
  };

  const handleUploadAndVerify = async () => {
    if (!passId || capturing || verifying) return;
    setError(null);
    setAdmitError(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm.status !== 'granted') {
          setError(t('photos_perm_desc_gate', 'Photo library permission is required to select a visitor photo.'));
          return;
        }
        if (!(await confirmPickerDisclosure('photo'))) return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;

      setCapturing(true);
      const prepared = await prepareImageForUpload(result.assets[0], {
        maxDimension: MAX_VERIFY_DIMENSION,
        quality: OUTPUT_QUALITY,
        prefix: 'visitor_upload',
        base64: false,
      });
      await verifyForPass(passId, prepared);
    } catch (err: any) {
      setError((prev) => prev || err?.message || t('visitor_face_verify_failed', 'Could not verify visitor face.'));
    } finally {
      setCapturing(false);
    }
  };

  const handleApproveAdmit = async () => {
    if (!verifyResult?.matched || admitting) return;
    setAdmitting(true);
    setAdmitError(null);
    try {
      await onVerifiedAdmit(verifyResult.faceVerificationToken);
      onClose();
    } catch (err: any) {
      setAdmitError(err?.response?.data?.message || err?.message || t('admit_failed', 'Could not admit visitor.'));
    } finally {
      setAdmitting(false);
    }
  };

  const renderBody = () => {
    if (verifyResult?.matched && verifyResult.passSummary) {
      const summary = verifyResult.passSummary;
      const pct = Math.round((verifyResult.confidence || 0) * 100);
      return (
        <ScrollView
          className="flex-1 bg-background"
          contentContainerClassName="px-5 py-6 justify-center flex-grow"
          showsVerticalScrollIndicator={false}
        >
          <View className="p-4 rounded-2xl bg-card border border-border mb-4">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center">
                <Icon as={CheckCircle2} size={22} className="text-success me-2" />
                <Text className="text-base font-bold text-foreground">{summary.visitorName}</Text>
              </View>
              <StatusBadge label={t('gate_face_match', '{percent}% Match', { percent: pct })} variant="success" size="sm" />
            </View>
            <View className="pt-2 border-t border-border">
              <DetailRow label={t('pass_type', 'Pass Type')} value={summary.passType} />
              {summary.phone ? <DetailRow label={t('phone', 'Phone')} value={summary.phone} /> : null}
              {summary.validUntil ? (
                <DetailRow
                  label={t('valid_until', 'Valid Until')}
                  value={new Date(summary.validUntil).toLocaleString()}
                  isLast
                />
              ) : null}
            </View>
          </View>

          {admitError ? <Text className="text-xs text-destructive text-center mb-3">{admitError}</Text> : null}

          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={admitting} onPress={resetVerify}>
              <Icon as={RefreshCcw} size={15} className="text-foreground me-1.5" />
              <Text className="text-sm font-semibold text-foreground">{t('rescan', 'Rescan')}</Text>
            </Button>
            <Button variant="default" className="flex-1" disabled={admitting} onPress={handleApproveAdmit}>
              {admitting ? <ActivityIndicator color="#ffffff" className="me-1.5" /> : null}
              <Text className="text-sm font-semibold text-primary-foreground">
                {t('approve_and_admit', 'Approve & Admit')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      );
    }

    if (verifyResult && !verifyResult.matched) {
      const notEnrolled = verifyResult.reason === 'NO_FACE_ENROLLED_FOR_PASS';
      const matchPct =
        typeof verifyResult.confidence === 'number'
          ? Math.max(0, Math.round(verifyResult.confidence * 100))
          : null;
      return (
        <View className="flex-1 bg-background px-6 justify-center">
          <EmptyState
            icon={ScanFace}
            title={
              notEnrolled
                ? t('visitor_no_face_enrolled', 'No Face Enrolled for This Pass')
                : t('visitor_face_mismatch', 'Face Does Not Match Pass')
            }
            description={
              notEnrolled
                ? t('visitor_use_qr_pin', 'Use the QR/PIN verification sheet to admit this visitor.')
                : matchPct !== null
                ? t(
                    'gate_face_mismatch_percent',
                    'The scanned face did not match the enrolled pass holder ({percent}% similarity). Try again with better lighting or upload a clearer photo.',
                    { percent: matchPct }
                  )
                : t('visitor_face_mismatch_desc', 'The scanned face did not match the enrolled pass holder.')
            }
          />
          <View className="flex-row gap-3 mt-4">
            {!notEnrolled ? (
              <Button variant="outline" className="flex-1" onPress={resetVerify}>
                <Text className="text-sm font-semibold text-foreground">{t('try_again', 'Try Again')}</Text>
              </Button>
            ) : null}
            <Button variant="default" className="flex-1" onPress={onClose}>
              <Text className="text-sm font-semibold text-primary-foreground">{t('close', 'Close')}</Text>
            </Button>
          </View>
        </View>
      );
    }

    if (!permission) {
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#ffffff" />
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View className="flex-1 items-center justify-center px-8">
          <CameraOff size={40} color="#94a3b8" />
          <Text className="text-white text-center font-semibold mt-4 mb-2">
            {t('camera_permission_title', 'Camera access is needed')}
          </Text>
          <Button variant="default" onPress={permission.canAskAgain === false ? () => void Linking.openSettings() : requestPermission}>
            <Text className="text-sm font-semibold text-primary-foreground">
              {permission.canAskAgain === false ? t('open_settings', 'Open Settings') : t('continue', 'Continue')}
            </Text>
          </Button>
        </View>
      );
    }

    return (
      <View className="flex-1 overflow-hidden">
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          enableTorch={torchOn}
          onCameraReady={() => setCameraReady(true)}
        />
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View className="w-[240px] h-[290px] rounded-[145px] border-2 border-dashed border-white/85">
            {/* The box's own border moves its contents in by 2. */}
            <LightStrip left={-2} top={-2} width={240} height={290} radius={120} />
          </View>
          <Text className="text-white/90 text-xs font-semibold mt-4 px-6 text-center">
            {visitorName
              ? t('verify_named_visitor', `Center ${visitorName}'s face in the oval`)
              : t('gate_face_scan_hint', 'Ask visitor to look straight at the camera')}
          </Text>
        </View>
      </View>
    );
  };

  const showControls = !verifyResult && permission?.granted;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" supportedOrientations={['portrait', 'landscape']} onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-black">
        <View className="flex-row items-center justify-between px-4 pb-3 z-10" style={{ paddingTop: Math.max(insets.top + 8, 24) }}>
          <View className="w-[5.5rem] items-start">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('close', 'Close')}
              className="h-10 w-10 rounded-full bg-white/15 items-center justify-center"
            >
              <X size={20} color="#ffffff" />
            </Pressable>
          </View>
          <Text
            numberOfLines={1}
            className="flex-1 min-w-0 text-white font-bold text-center"
          >
            {t('verify_visitor_face', 'Verify Visitor Face')}
          </Text>
          {showControls ? (
            <View className="w-[5.5rem] flex-row items-center justify-end gap-2">
              <Pressable
                onPress={() => setTorchOn((p) => !p)}
                accessibilityRole="button"
                accessibilityLabel={t('toggle_flash', 'Toggle flash')}
                className={`h-10 w-10 rounded-full items-center justify-center ${
                  torchOn ? 'bg-warning' : 'bg-white/15'
                }`}
              >
                {torchOn ? <Zap size={18} color="#000000" /> : <ZapOff size={18} color="#ffffff" />}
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
                className="h-10 w-10 rounded-full bg-white/15 items-center justify-center"
              >
                <SwitchCamera size={20} color="#ffffff" />
              </Pressable>
            </View>
          ) : (
            <View className="w-[5.5rem]" />
          )}
        </View>

        <View className="flex-1">{renderBody()}</View>

        {!verifyResult ? (
          <View className="px-6 pt-4 items-center gap-3 bg-black" style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
            {error ? (
              <View className="w-full px-3.5 py-2.5 rounded-xl bg-danger/20 border border-danger/50">
                <Text className="text-[#FFB4B4] text-xs font-semibold text-center">{error}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center justify-between w-full max-w-sm">
              <View className="flex-1 items-start">
                <Pressable
                  onPress={handleUploadAndVerify}
                  disabled={capturing || verifying}
                  accessibilityRole="button"
                  accessibilityLabel={t('upload_photo_verify', 'Upload Photo')}
                  className="flex-row items-center gap-1.5 px-3 py-2.5 rounded-full bg-white/15 border border-white/25"
                >
                  {capturing || verifying ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <ImageIcon size={16} color="#ffffff" />
                  )}
                  <Text numberOfLines={1} className="text-white text-xs font-semibold">
                    {t('upload_photo', 'Upload')}
                  </Text>
                </Pressable>
              </View>

              <View className="shrink-0 items-center justify-center px-3">
                {showControls ? (
                  <Pressable
                    onPress={handleCaptureAndVerify}
                    disabled={!cameraReady || capturing || verifying}
                    accessibilityRole="button"
                    accessibilityLabel={t('scan_face', 'Scan Face')}
                    className="h-[4.5rem] w-[4.5rem] rounded-full border-4 border-white items-center justify-center"
                  >
                    {capturing || verifying ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <View className="h-[3.5rem] w-[3.5rem] rounded-full bg-white" />
                    )}
                  </Pressable>
                ) : null}
              </View>

              <View className="flex-1" />
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

export default VisitorFaceVerifyModal;
