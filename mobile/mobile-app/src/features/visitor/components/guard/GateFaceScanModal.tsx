import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Image, Modal, Pressable, ActivityIndicator, ScrollView, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  Image as ImageIcon,
  Pause,
  Play,
  QrCode,
  RefreshCcw,
  ScanFace,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StaffAvatar } from '@/src/features/staff/components/StaffAvatar';
import staffService, { getDepartmentLabel, resolveStaffPhotoUrl, type StaffPhotoFile } from '@/src/features/staff/services/staffService';
import { useAutoFaceScan } from '@/src/features/staff/hooks/useAutoFaceScan';
import type { FaceProbeOutcome } from '@/src/features/staff/hooks/useStaffFace';
import visitorFaceService, { type GateFaceIdentifyResponse } from '../../services/visitorFaceService';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { getImageUrl } from '@/src/utils/imageUrl';
import { confirmPickerDisclosure } from '@/src/utils/pickerDisclosure';
import { useTranslation } from '@/src/utils/i18n';

interface GateFaceScanModalProps {
  visible: boolean;
  gateId?: string;
  onClose: () => void;
  onAdmitVisitor: (params: { passId: string; code?: string; faceVerificationToken?: string }) => Promise<void>;
  onCheckoutVisitor: (logId: string) => Promise<void>;
  onStaffAttendanceRecorded?: () => void;
  onFallbackToQr?: () => void;
}

const MAX_VERIFY_DIMENSION = 960;
const PROBE_DIMENSION = 480;
const OUTPUT_QUALITY = 0.78;
const PROBE_QUALITY = 0.65;

/**
 * Unified Gate Face Scan modal: captures or uploads a face once and verifies
 * against both active Visitor Passes and Staff profiles.
 */
export const GateFaceScanModal: React.FC<GateFaceScanModalProps> = ({
  visible,
  gateId = 'Main Gate',
  onClose,
  onAdmitVisitor,
  onCheckoutVisitor,
  onStaffAttendanceRecorded,
  onFallbackToQr,
}) => {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const defaultFacing: 'front' | 'back' = Platform.OS === 'web' ? 'front' : 'back';
  const [facing, setFacing] = useState<'front' | 'back'>(defaultFacing);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GateFaceIdentifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [staffDoneMsg, setStaffDoneMsg] = useState<string | null>(null);

  const captureProcessedFrame = useCallback(
    async (silent: boolean) => {
      if (!cameraRef.current || !cameraReady) return null;
      const pic = await cameraRef.current.takePictureAsync(
        // No skipProcessing: on Android it returns the unrotated sensor dimensions (or -1).
        silent
          ? { quality: 0.6, shutterSound: false, animateShutter: false }
          : { quality: 0.85 }
      );
      if (!pic?.uri) throw new Error('No image captured');
      return prepareImageForUpload(
        {
          uri: pic.uri,
          width: pic.width,
          height: pic.height,
          mimeType: 'image/jpeg',
          fileName: `gate_face_${Date.now()}.jpg`,
        },
        {
          maxDimension: silent ? PROBE_DIMENSION : MAX_VERIFY_DIMENSION,
          quality: silent ? PROBE_QUALITY : OUTPUT_QUALITY,
          prefix: 'gate_face',
          base64: false,
        }
      );
    },
    [cameraReady]
  );

  // Overlapping captures can be rejected by the native camera, so the shutter waits for an auto frame.
  const pendingCaptureRef = useRef<Promise<unknown> | null>(null);
  // Bumped on reset so a late response can't show the previous person.
  const requestSeqRef = useRef(0);
  // One key per verification token, so retrying after a lost response can't record attendance twice.
  const idempotencyRef = useRef<{ token: string; key: string } | null>(null);

  const captureProbeFrame = useCallback(() => {
    const job = captureProcessedFrame(true).catch(() => null);
    pendingCaptureRef.current = job;
    return job;
  }, [captureProcessedFrame]);

  const probeGateIdentify = useCallback(async (photo: StaffPhotoFile): Promise<FaceProbeOutcome> => {
    try {
      const res = await visitorFaceService.gateIdentify({
        uri: photo.uri,
        name: photo.name || `gate_face_${Date.now()}.jpg`,
        type: photo.type || 'image/jpeg',
      });
      return { ok: true, result: res as any };
    } catch (err: any) {
      const data = err?.response?.data;
      const errorCode = data?.code || data?.errorCode || '';
      const message = data?.message || data?.error || err?.message || 'Face scan failed';
      return { ok: false, errorCode, statusCode: err?.response?.status, message };
    }
  }, []);

  const {
    autoScanEnabled,
    isProbing,
    guidanceState,
    guidanceMessage,
    toggleAutoScan,
    resetAutoScan,
  } = useAutoFaceScan({
    visible: visible && Boolean(permission?.granted),
    cameraReady,
    hasResult: Boolean(result || staffDoneMsg),
    isBusy: busy || submitting,
    captureFrame: captureProbeFrame,
    probeIdentify: probeGateIdentify,
    onResult: useCallback((res: any) => {
      setError(null);
      setResult(res as GateFaceIdentifyResponse);
    }, []),
    onFatalError: useCallback((msg: string) => {
      setError(msg);
    }, []),
    t,
  });

  const resetState = useCallback(() => {
    requestSeqRef.current += 1;
    setResult(null);
    setError(null);
    setActionError(null);
    setStaffDoneMsg(null);
    setBusy(false);
    setSubmitting(false);
    resetAutoScan();
  }, [resetAutoScan]);

  useEffect(() => {
    if (visible) {
      setFacing(defaultFacing);
      setTorchOn(false);
      setCameraReady(false);
      resetState();
    }
  }, [visible, defaultFacing, resetState]);

  // A result view unmounts the camera; the next preview must report ready again before we capture.
  const hasResultView = Boolean(result || staffDoneMsg);
  useEffect(() => {
    if (hasResultView) setCameraReady(false);
  }, [hasResultView]);

  const runIdentify = async (photo: { uri: string; name: string; type: string }) => {
    const seq = requestSeqRef.current;
    setBusy(true);
    setError(null);
    setActionError(null);
    try {
      const res = await visitorFaceService.gateIdentify({
        uri: photo.uri,
        name: photo.name || `gate_face_${Date.now()}.jpg`,
        type: photo.type || 'image/jpeg',
      });
      if (seq === requestSeqRef.current) setResult(res);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        t('face_scan_failed', 'Could not verify face. Please try again or use QR scan.');
      if (seq === requestSeqRef.current) setError(msg);
    } finally {
      if (seq === requestSeqRef.current) setBusy(false);
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || !cameraReady || busy) return;
    setBusy(true);
    setError(null);
    try {
      const seq = requestSeqRef.current;
      await pendingCaptureRef.current;
      const prepared = await captureProcessedFrame(false);
      if (seq !== requestSeqRef.current) return;
      if (!prepared) throw new Error('No image captured');
      await runIdentify(prepared);
    } catch (err: any) {
      setError((prev) => prev || err?.message || t('face_scan_failed', 'Could not verify face.'));
      setBusy(false);
    }
  };

  const handleUploadPhoto = async () => {
    if (busy) return;
    setError(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (perm.status !== 'granted') {
          setError(t('photos_perm_desc_gate', 'Photo library permission is required to select a photo.'));
          return;
        }
        if (!(await confirmPickerDisclosure('photo'))) return;
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets?.[0]) return;

      setBusy(true);
      const prepared = await prepareImageForUpload(picked.assets[0], {
        maxDimension: MAX_VERIFY_DIMENSION,
        quality: OUTPUT_QUALITY,
        prefix: 'gate_upload',
        base64: false,
      });
      await runIdentify(prepared);
    } catch (err: any) {
      setError((prev) => prev || err?.message || t('face_scan_failed', 'Could not verify face.'));
      setBusy(false);
    }
  };

  const handleAdmitVisitor = async () => {
    if (!result?.matched || result.kind !== 'VISITOR' || !result.passSummary?._id || submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await onAdmitVisitor({
        passId: result.passSummary._id,
        code: result.passSummary.code,
        faceVerificationToken: result.faceVerificationToken,
      });
      onClose();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || err?.message || t('admit_failed', 'Could not admit visitor.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutVisitor = async () => {
    if (!result?.matched || result.kind !== 'VISITOR' || !result.activeLogId || submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await onCheckoutVisitor(result.activeLogId);
      onClose();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || err?.message || t('checkout_failed', 'Could not check out visitor.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStaff = async () => {
    if (!result?.matched || result.kind !== 'STAFF' || !result.faceVerificationToken || submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const action = result.openSession ? 'EXIT' : result.openSession === null ? 'ENTRY' : 'AUTO';
      const token = result.faceVerificationToken;
      if (idempotencyRef.current?.token !== token) {
        idempotencyRef.current = { token, key: `face_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
      }
      const idempotencyKey = idempotencyRef.current.key;
      const res = await staffService.scanAttendance({
        scannedPayload: token,
        gateId,
        action,
        idempotencyKey,
        notes: 'Verified via Unified Gate Face Scan',
      });
      const verb = res.action === 'EXIT' ? t('checked_out', 'Checked Out') : t('checked_in', 'Checked In');
      setStaffDoneMsg(`${result.technician?.name || 'Staff'} — ${verb}`);
      onStaffAttendanceRecorded?.();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || err?.message || t('attendance_record_failed', 'Failed to record attendance.'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderBody = () => {
    if (staffDoneMsg) {
      return (
        <View className="flex-1 bg-background px-6 justify-center items-center gap-4">
          <CheckCircle2 size={56} className="text-emerald-500" />
          <Text className="text-lg font-bold text-foreground text-center">{staffDoneMsg}</Text>
          <View className="flex-row gap-3 w-full mt-2">
            <Button variant="outline" className="flex-1" onPress={resetState}>
              <Text className="text-sm font-semibold text-foreground">{t('scan_next', 'Scan Next')}</Text>
            </Button>
            <Button variant="default" className="flex-1" onPress={onClose}>
              <Text className="text-sm font-semibold text-primary-foreground">{t('done', 'Done')}</Text>
            </Button>
          </View>
        </View>
      );
    }

    if (result?.matched && result.kind === 'VISITOR' && result.passSummary) {
      const pct = Math.round((result.confidence || 0) * 100);
      const summary = result.passSummary;
      const isExit = result.action === 'EXIT' && Boolean(result.activeLogId);
      return (
        <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 py-6 justify-center flex-grow">
          <View className="p-4 rounded-2xl bg-card border border-border mb-4">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center flex-1 min-w-0 me-2">
                <CheckCircle2 size={22} className="text-emerald-500 me-2 shrink-0" />
                <Text className="text-base font-bold text-foreground" numberOfLines={1}>
                  {summary.visitorName}
                </Text>
              </View>
              <StatusBadge
                label={isExit ? `Inside • ${pct}% Match` : `${pct}% Match`}
                variant={isExit ? 'warning' : 'success'}
                size="sm"
              />
            </View>
            <View className="pt-2 border-t border-border/60">
              <DetailRow label={t('category', 'Category')} value={isExit ? 'Currently Inside (Check-Out)' : 'Visitor Pass (Check-In)'} />
              <DetailRow label={t('pass_type', 'Pass Type')} value={summary.passType} />
              {summary.code ? <DetailRow label={t('pass_code', 'Pass Code')} value={summary.code} /> : null}
              {summary.phone ? <DetailRow label={t('phone', 'Phone')} value={summary.phone} /> : null}
              {summary.validUntil ? (
                <DetailRow label={t('valid_until', 'Valid Until')} value={new Date(summary.validUntil).toLocaleString()} isLast />
              ) : null}
            </View>
          </View>
          {actionError ? <Text className="text-xs text-destructive text-center mb-3">{actionError}</Text> : null}
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={submitting} onPress={resetState}>
              <RefreshCcw size={15} className="text-foreground me-1.5" />
              <Text className="text-sm font-semibold text-foreground">{t('rescan', 'Rescan')}</Text>
            </Button>
            <Button
              variant="default"
              className="flex-1"
              disabled={submitting}
              onPress={isExit ? handleCheckoutVisitor : handleAdmitVisitor}
            >
              {submitting ? <ActivityIndicator color="#ffffff" className="me-1.5" /> : null}
              <Text className="text-sm font-semibold text-primary-foreground">
                {isExit ? t('gate_check_out', 'Gate Check-Out') : t('approve_and_admit', 'Approve & Admit')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      );
    }

    if (result?.matched && result.kind === 'STAFF' && result.technician) {
      const pct = Math.round((result.confidence || 0) * 100);
      const tech = result.technician;
      const isExit = Boolean(result.openSession);
      return (
        <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 py-6 justify-center flex-grow">
          <View className="p-4 rounded-2xl bg-card border border-border mb-4">
            <View className="flex-row items-center mb-3">
              <StaffAvatar name={tech.name} photoUrl={resolveStaffPhotoUrl(tech.photoUrl)} size={56} />
              <View className="flex-1 ms-3">
                <Text className="text-base font-bold text-foreground">{tech.name}</Text>
                <Text className="text-xs text-muted-foreground">
                  {getDepartmentLabel(tech as any)}
                  {tech.staffCode ? ` • ${tech.staffCode}` : ''}
                </Text>
              </View>
              <StatusBadge label={`${pct}% Match`} variant="success" size="sm" />
            </View>
          </View>
          {actionError ? <Text className="text-xs text-destructive text-center mb-3">{actionError}</Text> : null}
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={submitting} onPress={resetState}>
              <RefreshCcw size={15} className="text-foreground me-1.5" />
              <Text className="text-sm font-semibold text-foreground">{t('rescan', 'Rescan')}</Text>
            </Button>
            <Button variant="default" className="flex-1" disabled={submitting} onPress={handleConfirmStaff}>
              {submitting ? <ActivityIndicator color="#ffffff" className="me-1.5" /> : null}
              <Text className="text-sm font-semibold text-primary-foreground">
                {isExit ? t('staff_check_out', 'Check Out') : t('staff_check_in', 'Check In')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      );
    }

    if (result && !result.matched) {
      return (
        <View className="flex-1 bg-background px-6 justify-center">
          <EmptyState
            icon={ScanFace}
            title={
              result.reason === 'PASS_NOT_USABLE'
                ? t('visitor_pass_not_usable_title', 'Visitor Pass Cannot Be Used')
                : result.ambiguous
                  ? t('face_ambiguous_title', 'Multiple Possible Matches')
                  : t('face_no_match_title', 'Face Not Recognized')
            }
            description={
              result.reason === 'PASS_NOT_USABLE' && result.message
                ? result.message
                : result.ambiguous
                  ? t('gate_face_ambiguous_desc', 'This face is close to more than one person. Verify with the QR pass.')
                  : t(
                      'gate_face_no_match_desc',
                      'No active Visitor Pass or Staff profile matched this face. Try again in better light or use QR Scan.'
                    )
            }
          />
          <View className="flex-row gap-3 mt-4">
            <Button variant="outline" className="flex-1" onPress={resetState}>
              <Text className="text-sm font-semibold text-foreground">{t('try_again', 'Try Again')}</Text>
            </Button>
            {onFallbackToQr ? (
              <Button
                variant="default"
                className="flex-1"
                onPress={() => {
                  onClose();
                  onFallbackToQr();
                }}
              >
                <QrCode size={15} className="text-primary-foreground me-1.5" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  {t('use_qr_instead', 'Use QR Scan')}
                </Text>
              </Button>
            ) : null}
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
            <Text className="text-sm font-semibold text-primary-foreground">{permission.canAskAgain === false ? t('open_settings', 'Open Settings') : t('continue', 'Continue')}</Text>
          </Button>
        </View>
      );
    }

    const ovalBorderClass =
      guidanceState === 'scanning'
        ? 'border-emerald-400/90'
        : guidanceState === 'hint'
          ? 'border-amber-400/90'
          : 'border-white/75';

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
          <View className={`w-[240px] h-[290px] rounded-[145px] border-2 border-dashed ${ovalBorderClass}`} />
          <View className="mt-4 px-4 py-2 rounded-full bg-black/65 flex-row items-center gap-2">
            {isProbing ? <ActivityIndicator size="small" color="#34d399" /> : null}
            <Text className="text-white text-xs font-semibold text-center">{guidanceMessage}</Text>
          </View>
        </View>
      </View>
    );
  };

  const showCameraControls = !result && !staffDoneMsg && permission?.granted;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-black">
        <View className="flex-row items-center justify-between px-4 pb-3 z-10" style={{ paddingTop: Math.max(insets.top + 8, 24) }}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('close', 'Close')}
            className="h-10 w-10 rounded-full bg-white/15 items-center justify-center"
          >
            <X size={20} color="#ffffff" />
          </Pressable>
          <Text className="text-white font-bold">{t('gate_face_scan', 'Face Scan')}</Text>
          {showCameraControls ? (
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => setTorchOn((p) => !p)}
                accessibilityRole="button"
                accessibilityLabel={t('toggle_flash', 'Toggle flash')}
                className={`h-10 w-10 rounded-full items-center justify-center ${torchOn ? 'bg-amber-400' : 'bg-white/15'}`}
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
            <View className="h-10 w-10" />
          )}
        </View>

        {result?.blacklistWarning ? (
          <View className="mx-4 mt-3 p-3 rounded-2xl border border-destructive bg-destructive/10 flex-row items-center">
            {result.blacklistWarning.photoUrl ? (
              <Image
                source={{ uri: getImageUrl(result.blacklistWarning.photoUrl) }}
                style={{ width: 56, height: 56, borderRadius: 12, marginRight: 12 }}
              />
            ) : (
              <AlertTriangle size={28} color="#dc2626" style={{ marginRight: 12 }} />
            )}
            <View className="flex-1">
              <Text className="text-sm font-bold text-destructive">
                {t('blacklist_lookalike_warning', 'Resembles a restricted visitor - verify ID')}
              </Text>
              <Text className="text-xs text-foreground" numberOfLines={2}>
                {result.blacklistWarning.name}: {result.blacklistWarning.reason}
              </Text>
            </View>
          </View>
        ) : null}
        <View className="flex-1">{renderBody()}</View>

        {!result && !staffDoneMsg ? (
          <View className="px-6 pt-4 items-center gap-3 bg-black" style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
            {error ? (
              <View className="w-full px-3.5 py-2.5 rounded-xl bg-red-500/20 border border-red-400/50">
                <Text className="text-red-200 text-xs font-semibold text-center">{error}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center justify-center gap-4">
              {showCameraControls ? (
                <Pressable
                  onPress={toggleAutoScan}
                  accessibilityRole="button"
                  accessibilityLabel={autoScanEnabled ? t('pause_auto_scan', 'Pause Auto Scan') : t('resume_auto_scan', 'Resume Auto Scan')}
                  className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/15 border border-white/25"
                >
                  {autoScanEnabled ? <Pause size={15} color="#ffffff" /> : <Play size={15} color="#34d399" />}
                  <Text className="text-white text-xs font-semibold">
                    {autoScanEnabled ? t('auto_on', 'Auto') : t('auto_paused', 'Paused')}
                  </Text>
                </Pressable>
              ) : null}
              {showCameraControls ? (
                <Pressable
                  onPress={handleCapture}
                  disabled={!cameraReady || busy}
                  accessibilityRole="button"
                  accessibilityLabel={t('scan_face', 'Scan Face')}
                  className="h-[72px] w-[72px] rounded-full border-4 border-white items-center justify-center"
                >
                  {busy ? <ActivityIndicator color="#ffffff" /> : <View className="h-[56px] w-[56px] rounded-full bg-white" />}
                </Pressable>
              ) : null}
              <Pressable
                onPress={handleUploadPhoto}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t('upload_photo_verify', 'Upload Photo')}
                className="flex-row items-center gap-2 px-4 py-3 rounded-full bg-white/15 border border-white/25"
              >
                {busy ? <ActivityIndicator color="#ffffff" size="small" /> : <ImageIcon size={18} color="#ffffff" />}
                <Text className="text-white text-xs font-semibold">{t('upload_photo', 'Upload Photo')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

export default GateFaceScanModal;
