import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Modal, Pressable, ActivityIndicator, ScrollView, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  CameraOff,
  CheckCircle2,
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
import { StaffAvatar } from './StaffAvatar';
import { useStaffFace } from '../hooks/useStaffFace';
import { useAutoFaceScan } from '../hooks/useAutoFaceScan';
import {
  getDepartmentLabel,
  resolveStaffPhotoUrl,
  staffService,
} from '../services/staffService';
import { useTranslation } from '@/src/utils/i18n';

interface StaffFaceScanModalProps {
  visible: boolean;
  gateId?: string;
  onClose: () => void;
  onAttendanceRecorded?: () => void;
  onFallbackToQr?: () => void;
  onSwitchToVisitorFace?: () => void;
}

const OUTPUT_SIZE = 720;
const OUTPUT_QUALITY = 0.75;
const PROBE_OUTPUT_SIZE = 480;
const PROBE_OUTPUT_QUALITY = 0.65;

export const StaffFaceScanModal: React.FC<StaffFaceScanModalProps> = ({
  visible,
  gateId = 'Main Gate',
  onClose,
  onAttendanceRecorded,
  onFallbackToQr,
  onSwitchToVisitorFace,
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
  const [submittingScan, setSubmittingScan] = useState(false);
  const [scanSuccessMsg, setScanSuccessMsg] = useState<string | null>(null);
  const [scanSubmitError, setScanSubmitError] = useState<string | null>(null);

  const {
    identifying,
    error,
    identifyResult,
    identify,
    probeIdentify,
    setIdentifyResult,
    resetIdentify,
    setError,
  } = useStaffFace();

  const captureProcessedFrame = useCallback(async (silent: boolean) => {
    if (!cameraRef.current || !cameraReady) return null;
    // Never use skipProcessing: on Android it returns unrotated sensor dimensions (or -1),
    // so the centre crop below can fall outside the image and the frame is lost.
    const pic = await cameraRef.current.takePictureAsync(
      silent
        ? { quality: 0.6, shutterSound: false, animateShutter: false }
        : { quality: 0.8 }
    );
    if (!pic?.uri) return null;

    const targetSize = silent ? PROBE_OUTPUT_SIZE : OUTPUT_SIZE;
    const targetQuality = silent ? PROBE_OUTPUT_QUALITY : OUTPUT_QUALITY;
    const width = pic.width || targetSize;
    const height = pic.height || targetSize;
    const side = Math.min(width, height);
    const actions: ImageManipulator.Action[] = [
      {
        crop: {
          originX: Math.round((width - side) / 2),
          originY: Math.round((height - side) / 2),
          width: side,
          height: side,
        },
      },
      { resize: { width: Math.min(targetSize, side) } },
    ];

    const processed = await ImageManipulator.manipulateAsync(pic.uri, actions, {
      compress: targetQuality,
      format: ImageManipulator.SaveFormat.JPEG,
    });

    return {
      uri: processed.uri,
      name: `gate_face_${Date.now()}.jpg`,
      type: 'image/jpeg',
    };
  }, [cameraReady]);

  // Overlapping captures can be rejected by the native camera, so the shutter waits for an auto frame.
  const pendingCaptureRef = useRef<Promise<unknown> | null>(null);

  const captureProbeFrame = useCallback(() => {
    const job = captureProcessedFrame(true).catch(() => null);
    pendingCaptureRef.current = job;
    return job;
  }, [captureProcessedFrame]);

  const {
    autoScanEnabled,
    pausedReason,
    isProbing,
    guidanceState,
    guidanceMessage,
    toggleAutoScan,
    resetAutoScan,
  } = useAutoFaceScan({
    visible: visible && Boolean(permission?.granted),
    cameraReady,
    hasResult: Boolean(identifyResult || scanSuccessMsg),
    isBusy: capturing || identifying || submittingScan,
    captureFrame: captureProbeFrame,
    probeIdentify,
    onResult: useCallback(
      (res) => {
        setError(null);
        setIdentifyResult(res);
      },
      [setError, setIdentifyResult]
    ),
    onFatalError: useCallback(
      (msg) => {
        setError(msg);
      },
      [setError]
    ),
    t,
  });

  // A result view unmounts the camera; the next preview must report ready again before we capture.
  const hasResultView = Boolean(identifyResult || scanSuccessMsg);
  useEffect(() => {
    if (hasResultView) setCameraReady(false);
  }, [hasResultView]);

  const handleRescan = useCallback(() => {
    setScanSuccessMsg(null);
    setScanSubmitError(null);
    resetIdentify();
    resetAutoScan();
  }, [resetIdentify, resetAutoScan]);

  useEffect(() => {
    if (visible) {
      setFacing('back');
      setTorchOn(false);
      setCameraReady(false);
      setCapturing(false);
      setSubmittingScan(false);
      setScanSuccessMsg(null);
      setScanSubmitError(null);
      resetIdentify();
    }
  }, [visible, resetIdentify]);

  const handleCaptureAndIdentify = async () => {
    if (!cameraRef.current || !cameraReady || capturing || identifying) return;
    setCapturing(true);
    setError(null);
    setScanSubmitError(null);
    setScanSuccessMsg(null);

    try {
      await pendingCaptureRef.current;
      const photo = await captureProcessedFrame(false);
      if (!photo) throw new Error('No image captured');
      await identify(photo);
    } catch (err: any) {
      // useStaffFace.identify already sets error from the backend response
      setError((prev) => prev || err?.message || t('face_scan_failed', 'Could not verify face. Please try again or use QR scan.'));
    } finally {
      setCapturing(false);
    }
  };

  // One key per verification token, so retrying after a lost response can't record attendance twice.
  const idempotencyRef = useRef<{ token: string; key: string } | null>(null);

  const handleConfirmAttendance = async () => {
    if (!identifyResult?.matched || !identifyResult.faceVerificationToken || submittingScan) return;
    setSubmittingScan(true);
    setScanSubmitError(null);
    try {
      const openSession = (identifyResult as any).openSession;
      const action = openSession ? 'EXIT' : openSession === null ? 'ENTRY' : 'AUTO';
      const token = identifyResult.faceVerificationToken;
      if (idempotencyRef.current?.token !== token) {
        idempotencyRef.current = { token, key: `face_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
      }
      const idempotencyKey = idempotencyRef.current.key;

      const res = await staffService.scanAttendance({
        scannedPayload: token,
        gateId,
        action,
        idempotencyKey,
        notes: 'Verified via Face Scan',
      });

      setScanSuccessMsg(
        res?.message ||
          (res?.action === 'EXIT'
            ? t('staff_checked_out', 'Staff check-out recorded successfully.')
            : t('staff_checked_in', 'Staff check-in recorded successfully.'))
      );
      onAttendanceRecorded?.();
    } catch (err: any) {
      setScanSubmitError(
        err?.response?.data?.message ||
          err?.message ||
          t('attendance_record_failed', 'Could not record attendance. Please try QR scan.')
      );
    } finally {
      setSubmittingScan(false);
    }
  };

  const handleFallback = () => {
    onClose();
    onFallbackToQr?.();
  };

  const renderCameraOrResult = () => {
    if (scanSuccessMsg && identifyResult?.technician) {
      return (
        <View className="flex-1 bg-background px-6 justify-center items-center">
          <Icon as={CheckCircle2} size={56} className="text-success mb-3" />
          <Text className="text-lg font-bold text-foreground text-center">
            {identifyResult.technician.name}
          </Text>
          <Text className="text-sm text-muted-foreground text-center mt-1 mb-6">
            {scanSuccessMsg}
          </Text>
          <View className="flex-row gap-3 w-full">
            <Button variant="outline" className="flex-1" onPress={handleRescan}>
              <Text className="text-sm font-semibold text-foreground">
                {t('scan_next', 'Scan Next')}
              </Text>
            </Button>
            <Button variant="default" className="flex-1" onPress={onClose}>
              <Text className="text-sm font-semibold text-primary-foreground">
                {t('done', 'Done')}
              </Text>
            </Button>
          </View>
        </View>
      );
    }

    if (identifyResult?.matched && identifyResult.technician) {
      const tech = identifyResult.technician;
      const openSession = (identifyResult as any).openSession;
      const pct = Math.round((identifyResult.confidence || 0) * 100);
      const units = identifyResult.associatedUnits || [];
      const unitLabel = units
        .map((u) => u.unitNumber || u.blockOrBuilding)
        .filter(Boolean)
        .join(', ');
      const checkInTimeLabel = openSession?.checkInTime
        ? new Date(openSession.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      const categoryLabel = tech.staffCategory === 'UNIT' ? t('unit_staff', 'Unit Staff') : t('community_staff', 'Community Staff');
      const ctaLabel = openSession
        ? t('confirm_check_out', 'Confirm Check-Out')
        : openSession === null
          ? t('confirm_check_in', 'Confirm Check-In')
          : t('confirm_attendance', 'Confirm Check-In / Out');

      return (
        <ScrollView
          className="flex-1 bg-background"
          contentContainerClassName="px-5 py-6 justify-center flex-grow"
          showsVerticalScrollIndicator={false}
        >
          <View className="p-4 rounded-2xl bg-card border border-border mb-4">
            <View className="flex-row items-center mb-3">
              <StaffAvatar name={tech.name} photoUrl={resolveStaffPhotoUrl(tech.photoUrl)} size={64} />
              <View className="flex-1 ms-3">
                <Text className="text-base font-bold text-foreground text-start">{tech.name}</Text>
                {tech.designation ? (
                  <Text className="text-xs font-medium text-muted-foreground text-start mt-0.5">
                    {tech.designation}
                  </Text>
                ) : null}
                <View className="flex-row flex-wrap items-center gap-1.5 mt-2">
                  <StatusBadge label={`${pct}% Match`} variant="success" size="sm" />
                  <StatusBadge label={categoryLabel} variant={tech.staffCategory === 'UNIT' ? 'warning' : 'gold'} size="sm" />
                  {openSession ? (
                    <StatusBadge label={t('currently_inside', 'Inside')} variant="info" size="sm" />
                  ) : null}
                </View>
              </View>
            </View>

            <View className="pt-2 border-t border-border">
              <DetailRow label={t('department', 'Department')} value={getDepartmentLabel(tech) || '-'} />
              {tech.staffCode ? <DetailRow label={t('staff_code', 'Staff Code')} value={tech.staffCode} /> : null}
              {tech.type ? <DetailRow label={t('employment_type', 'Type')} value={tech.type} /> : null}
              {tech.phone ? <DetailRow label={t('phone', 'Phone')} value={tech.phone} /> : null}
              {unitLabel ? <DetailRow label={t('assigned_units', 'Assigned Units')} value={unitLabel} /> : null}
              {openSession ? (
                <DetailRow
                  label={t('checked_in_at', 'Checked In')}
                  value={`${checkInTimeLabel}${openSession.checkInGate ? ` • ${openSession.checkInGate}` : ''}`}
                  isLast
                />
              ) : null}
            </View>
          </View>

          {scanSubmitError ? (
            <Text className="text-xs text-destructive text-center mb-3">{scanSubmitError}</Text>
          ) : null}

          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              disabled={submittingScan}
              onPress={handleRescan}
            >
              <Icon as={RefreshCcw} size={15} className="text-foreground me-1.5" />
              <Text className="text-sm font-semibold text-foreground">{t('rescan', 'Rescan')}</Text>
            </Button>
            <Button
              variant="default"
              className="flex-1"
              disabled={submittingScan}
              onPress={handleConfirmAttendance}
            >
              {submittingScan ? <ActivityIndicator color="#ffffff" className="me-1.5" /> : null}
              <Text className="text-sm font-semibold text-primary-foreground">{ctaLabel}</Text>
            </Button>
          </View>
        </ScrollView>
      );
    }

    if (identifyResult && !identifyResult.matched) {
      const candidates = identifyResult.candidates || [];
      return (
        <ScrollView
          className="flex-1 bg-background"
          contentContainerClassName="px-6 py-6 justify-center flex-grow"
          showsVerticalScrollIndicator={false}
        >
          <EmptyState
            icon={ScanFace}
            title={
              identifyResult.ambiguous
                ? t('face_ambiguous_title', 'Multiple Possible Matches')
                : t('face_no_match_title', 'Face Not Recognized')
            }
            description={
              identifyResult.ambiguous
                ? t('face_ambiguous_desc', 'Please verify using the staff QR pass or staff code.')
                : t('face_no_match_desc', 'Try scanning again in better light or use the staff QR pass.')
            }
          />
          {identifyResult.ambiguous && candidates.length > 0 ? (
            <View className="mt-3 gap-2">
              {candidates.map((cand) => (
                <View
                  key={cand._id}
                  className="p-3 rounded-xl bg-card border border-border flex-row items-center"
                >
                  <StaffAvatar
                    name={cand.name}
                    photoUrl={resolveStaffPhotoUrl(cand.photoUrl)}
                    size={42}
                  />
                  <View className="flex-1 ms-3">
                    <Text className="text-sm font-semibold text-foreground text-start">{cand.name}</Text>
                    <Text className="text-xs text-muted-foreground text-start">
                      {getDepartmentLabel(cand as any)}
                      {cand.staffCode ? ` • ${cand.staffCode}` : ''}
                    </Text>
                  </View>
                  <StatusBadge label={`${Math.round((cand.confidence || 0) * 100)}%`} variant="warning" size="sm" />
                </View>
              ))}
            </View>
          ) : null}
          <View className="flex-row gap-3 mt-4">
            <Button variant="outline" className="flex-1" onPress={handleRescan}>
              <Text className="text-sm font-semibold text-foreground">{t('try_again', 'Try Again')}</Text>
            </Button>
            {onFallbackToQr ? (
              <Button variant="default" className="flex-1" onPress={handleFallback}>
                <Icon as={QrCode} size={15} className="text-primary-foreground me-1.5" />
                <Text className="text-sm font-semibold text-primary-foreground">
                  {t('use_qr_instead', 'Use QR Pass')}
                </Text>
              </Button>
            ) : null}
          </View>
          {onSwitchToVisitorFace ? (
            <Button
              variant="outline"
              className="mt-3"
              onPress={() => {
                onClose();
                onSwitchToVisitorFace();
              }}
            >
              <Icon as={ScanFace} size={15} className="text-primary me-1.5" />
              <Text className="text-sm font-semibold text-primary-ink">
                {t('visitor_pass_face_instead', 'Verify Visitor Pass Face')}
              </Text>
            </Button>
          ) : null}
        </ScrollView>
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

    const ovalBorderClass =
      guidanceState === 'scanning'
        ? 'border-success/90'
        : guidanceState === 'hint'
          ? 'border-warning/90'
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
          <View className="mt-4 mx-6 px-4 py-2 rounded-full bg-black/65 flex-row items-center gap-2">
            {isProbing || identifying ? (
              <ActivityIndicator size="small" color="#34d399" />
            ) : null}
            <Text className="text-white/95 text-xs font-semibold text-center">
              {autoScanEnabled || pausedReason
                ? guidanceMessage
                : t('gate_face_scan_hint', 'Ask staff to look straight at the camera')}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const showCameraControls = !identifyResult && !scanSuccessMsg && permission?.granted;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
      statusBarTranslucent
    >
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
            {t('staff_face_scan_title', 'Staff Face Scan')}
          </Text>
          {showCameraControls ? (
            <View className="w-[5.5rem] flex-row items-center justify-end gap-2">
              <Pressable
                onPress={() => setTorchOn((prev) => !prev)}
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
                  resetAutoScan();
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

        <View className="flex-1">{renderCameraOrResult()}</View>

        {showCameraControls ? (
          <View className="px-6 pt-4 items-center gap-3 bg-black" style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
            {error ? (
              <View className="items-center gap-2 mb-1">
                <Text className="text-[#FFB4B4] text-xs text-center">{error}</Text>
                {onFallbackToQr ? (
                  <Button variant="outline" className="bg-zinc-800 border-zinc-600" onPress={handleFallback}>
                    <QrCode size={14} color="#ffffff" />
                    <Text className="text-white text-xs font-semibold ms-1.5">
                      {t('use_qr_instead', 'Use QR Pass Instead')}
                    </Text>
                  </Button>
                ) : null}
              </View>
            ) : null}

            <View className="flex-row items-center justify-between w-full max-w-sm">
              <View className="flex-1 items-start">
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-zinc-900 border-zinc-700"
                  onPress={toggleAutoScan}
                  accessibilityLabel={
                    autoScanEnabled
                      ? t('pause_auto_scan', 'Pause Auto-Scan')
                      : t('resume_auto_scan', 'Resume Auto-Scan')
                  }
                >
                  {autoScanEnabled ? (
                    <Pause size={14} color="#34d399" />
                  ) : (
                    <Play size={14} color="#ffffff" />
                  )}
                  <Text numberOfLines={1} className="text-white text-xs font-semibold ms-1.5">
                    {autoScanEnabled
                      ? t('auto_scan_on', 'Auto: ON')
                      : t('auto_scan_resume', 'Resume Auto')}
                  </Text>
                </Button>
              </View>

              <View className="shrink-0 items-center justify-center px-3">
                <Pressable
                  onPress={handleCaptureAndIdentify}
                  disabled={!cameraReady || capturing || identifying}
                  accessibilityRole="button"
                  accessibilityLabel={t('scan_face', 'Scan Face')}
                  className="h-[4.5rem] w-[4.5rem] rounded-full border-4 border-white items-center justify-center"
                >
                  {capturing || identifying ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View className="h-[3.5rem] w-[3.5rem] rounded-full bg-white" />
                  )}
                </Pressable>
              </View>

              <View className="flex-1" />
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

export default StaffFaceScanModal;
