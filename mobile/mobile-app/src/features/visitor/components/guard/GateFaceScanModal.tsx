import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Image, Modal, Pressable, ActivityIndicator, ScrollView, Platform, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  QrCode,
  RefreshCcw,
  SwitchCamera,
  X,
  XCircle,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import { StaffAvatar } from '@/src/features/staff/components/StaffAvatar';
import staffService, { getDepartmentLabel, resolveStaffPhotoUrl, type StaffPhotoFile } from '@/src/features/staff/services/staffService';
import { useAutoFaceScan } from '@/src/features/staff/hooks/useAutoFaceScan';
import type { FaceProbeOutcome } from '@/src/features/staff/hooks/useStaffFace';
import visitorFaceService, { type GateFaceIdentifyResponse } from '../../services/visitorFaceService';
import { prepareImageForUpload } from '@/src/utils/imageUpload';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useTranslation } from '@/src/utils/i18n';
import { BlurView } from 'expo-blur';
import { GlassIconButton } from '@/components/hardware/GlassIconButton';
import { FaceScanUnavailable } from './FaceScanUnavailable';
import { FaceScanFrame, type FaceGuidance } from '@/components/hardware/FaceScanFrame';

interface GateFaceScanModalProps {
  visible: boolean;
  gateId?: string;
  onClose: () => void;
  onAdmitVisitor: (params: { passId: string; code?: string; faceVerificationToken?: string }) => Promise<void>;
  onCheckoutVisitor: (logId: string) => Promise<void>;
  onStaffAttendanceRecorded?: () => void;
  onFallbackToQr?: () => void;
}

// Larger than a bare match needs: the photo/screen check studies a small crop around the face,
// and a tiny frame makes real faces look flat and get refused.
const PROBE_DIMENSION = 640;
const PROBE_QUALITY = 0.75;
// Frames are shrunk to PROBE_DIMENSION anyway; a full-resolution photo only adds capture and resize
// time. Android picks the closest size it has. iOS has no equivalent 4:3 preset, so it keeps its default.
const CAPTURE_SIZE = Platform.OS === 'android' ? '1920x1440' : undefined;
// Bad frames that say nothing about who is there: the head-turn step survives them. A photo or
// screen (SPOOF_DETECTED) is deliberately not here, so it always starts the check over.
const FACE_DOWN_CODES = new Set(['FACE_SERVICE_UNAVAILABLE', 'MODEL_NOT_READY']);
const RETRYABLE_FRAME_CODES = new Set([
  'NO_FACE_DETECTED',
  'FACE_TOO_SMALL',
  'POSE_NOT_FRONTAL',
  'BLURRY_IMAGE',
  'TOO_DARK',
  'TOO_BRIGHT',
]);

/**
 * Unified Gate Face Scan modal. It scans live camera frames on its own and checks them against
 * active Visitor Passes and Staff profiles. Two liveness layers keep photos and screens out:
 * the face service's anti-spoofing check on every frame, and a random head-turn step before a
 * match is released. A confirmed match is admitted, checked out or clocked in straight away.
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
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GateFaceIdentifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Face matching itself is down, as opposed to a face or pass that was refused.
  const [faceDown, setFaceDown] = useState(false);
  const [staffDoneMsg, setStaffDoneMsg] = useState<string | null>(null);
  // A refused admit / check-out / clock-in. Shown over the live camera, like a face that didn't match.
  const [rejection, setRejection] = useState<{ title: string; message: string } | null>(null);

  const captureProcessedFrame = useCallback(
    async () => {
      if (!cameraRef.current || !cameraReady) return null;
      // No skipProcessing: on Android it returns the unrotated sensor dimensions (or -1).
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.7, shutterSound: false, animateShutter: false });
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
          maxDimension: PROBE_DIMENSION,
          quality: PROBE_QUALITY,
          prefix: 'gate_face',
          base64: false,
        }
      );
    },
    [cameraReady]
  );

  // Bumped on reset so a late response can't show the previous person.
  const requestSeqRef = useRef(0);
  // One key per verification token, so retrying after a lost response can't record attendance twice.
  const idempotencyRef = useRef<{ token: string; key: string } | null>(null);

  const captureProbeFrame = useCallback(() => captureProcessedFrame().catch(() => null), [captureProcessedFrame]);

  // The pending head-turn step, if any. Sent with the next frames until it passes or expires.
  const challengeRef = useRef<string | null>(null);
  // Matches already acted on automatically, so a re-render can't admit someone twice.
  const autoActedRef = useRef<string | null>(null);

  const probeGateIdentify = useCallback(async (photo: StaffPhotoFile): Promise<FaceProbeOutcome> => {
    try {
      const res = await visitorFaceService.gateIdentify(
        {
          uri: photo.uri,
          name: photo.name || `gate_face_${Date.now()}.jpg`,
          type: photo.type || 'image/jpeg',
        },
        challengeRef.current
      );
      if (res?.challenge?.token && (res.reason === 'LIVENESS_CHALLENGE' || res.reason === 'TURN_MORE')) {
        challengeRef.current = res.challenge.token;
      } else {
        challengeRef.current = null;
      }
      return { ok: true, result: res as any };
    } catch (err: any) {
      const data = err?.response?.data;
      let errorCode = data?.code || data?.errorCode || '';
      if (challengeRef.current && RETRYABLE_FRAME_CODES.has(errorCode)) {
        // "Look straight" would contradict the turn they were just asked to make.
        if (errorCode === 'POSE_NOT_FRONTAL') errorCode = 'TURNED_TOO_FAR';
      } else if ([400, 403, 410].includes(err?.response?.status)) {
        // An expired or rejected step, or a photo / screen, starts over with a fresh one.
        challengeRef.current = null;
      }
      // Server faults carry internal wording ("Internal server error"); the guard gets a plain next step.
      const message =
        (err?.response?.status ?? 0) >= 500
          ? t('face_server_problem', 'Face check is having a problem right now. Try again or use QR Scan.')
          : data?.message || data?.error || err?.message || 'Face scan failed';
      if (FACE_DOWN_CODES.has(errorCode)) setFaceDown(true);
      return { ok: false, errorCode, statusCode: err?.response?.status, message };
    }
  }, [t]);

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
    hasResult: Boolean(result || staffDoneMsg || rejection),
    isBusy: submitting,
    captureFrame: captureProbeFrame,
    probeIdentify: probeGateIdentify,
    onResult: useCallback((res: any) => {
      setError(null);
      setResult(res as GateFaceIdentifyResponse);
    }, []),
    onFatalError: useCallback((msg: string) => {
      setError(msg);
    }, []),
    getChallengePrompt: useCallback(
      (res: any) => {
        if (res?.reason === 'LIVENESS_RETRY') return t('face_hint_hold_still', 'Hold still, checking again...');
        if (res?.reason !== 'LIVENESS_CHALLENGE' && res?.reason !== 'TURN_MORE') return null;
        const left = res?.challenge?.direction === 'LEFT';
        if (res.reason === 'TURN_MORE') {
          return left
            ? t('face_turn_more_left', 'A little more to their LEFT')
            : t('face_turn_more_right', 'A little more to their RIGHT');
        }
        return left
          ? t('face_turn_left', 'Ask them to turn their head slightly to their LEFT')
          : t('face_turn_right', 'Ask them to turn their head slightly to their RIGHT');
      },
      [t]
    ),
    t,
  });

  const resetState = useCallback(() => {
    requestSeqRef.current += 1;
    challengeRef.current = null;
    autoActedRef.current = null;
    setResult(null);
    setError(null);
    setFaceDown(false);
    setStaffDoneMsg(null);
    setRejection(null);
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
  // A face that didn't match stays on the camera screen, so it doesn't count here.
  const hasResultView = Boolean(result?.matched || staffDoneMsg);
  useEffect(() => {
    if (hasResultView) setCameraReady(false);
  }, [hasResultView]);

  // Back to the camera screen with the reason on it, instead of a separate result page.
  const showRejection = (title: string, message: string) => {
    setResult(null);
    setRejection({ title, message });
  };

  const handleAdmitVisitor = async () => {
    if (!result?.matched || result.kind !== 'VISITOR' || !result.passSummary?._id || submitting) return;
    setSubmitting(true);
    try {
      await onAdmitVisitor({
        passId: result.passSummary._id,
        code: result.passSummary.code,
        faceVerificationToken: result.faceVerificationToken,
      });
      setStaffDoneMsg(`${result.passSummary.visitorName || t('gate_visitor', 'Visitor')} — ${t('admitted', 'Admitted')}`);
    } catch (err: any) {
      showRejection(
        t('entry_refused', 'Entry Refused'),
        err?.response?.data?.message || err?.message || t('admit_failed', 'Could not admit visitor.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutVisitor = async () => {
    if (!result?.matched || result.kind !== 'VISITOR' || !result.activeLogId || submitting) return;
    setSubmitting(true);
    try {
      await onCheckoutVisitor(result.activeLogId);
      setStaffDoneMsg(`${result.passSummary?.visitorName || t('gate_visitor', 'Visitor')} — ${t('checked_out', 'Checked Out')}`);
    } catch (err: any) {
      showRejection(
        t('checkout_refused', 'Check-Out Failed'),
        err?.response?.data?.message || err?.message || t('checkout_failed', 'Could not check out visitor.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStaff = async () => {
    if (!result?.matched || result.kind !== 'STAFF' || !result.faceVerificationToken || submitting) return;
    setSubmitting(true);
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
      showRejection(
        t('attendance_refused', 'Attendance Not Recorded'),
        err?.response?.data?.message || err?.message || t('attendance_record_failed', 'Failed to record attendance.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  // A match that passed both liveness layers is acted on straight away. A blacklist look-alike
  // always waits for the guard. Starting the API call from an effect is intended here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!result?.matched || !result.livenessPassed || result.blacklistWarning) return;
    const key = result.faceVerificationToken || `${result.kind}:${result.passSummary?._id || result.technician?._id}`;
    if (autoActedRef.current === key) return;
    autoActedRef.current = key;
    if (result.kind === 'STAFF') {
      void handleConfirmStaff();
    } else if (result.kind === 'VISITOR') {
      if (result.action === 'EXIT' && result.activeLogId) void handleCheckoutVisitor();
      else void handleAdmitVisitor();
    }
    // The handlers read the same result; re-running on their identity would act twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Wrong person (no match, pass not usable) or a refused action: shown on the scanner screen.
  const refusal: { title: string; message: string } | null = rejection
    ? rejection
    : result && !result.matched
      ? {
          title:
            result.reason === 'PASS_NOT_USABLE'
              ? t('visitor_pass_not_usable_title', 'Visitor Pass Cannot Be Used')
              : result.ambiguous
                ? t('face_ambiguous_title', 'Multiple Possible Matches')
                : t('face_no_match_title', 'Face Not Recognized'),
          message:
            result.reason === 'PASS_NOT_USABLE' && result.message
              ? result.message
              : result.ambiguous
                ? t('gate_face_ambiguous_desc', 'This face is close to more than one person. Verify with the QR pass.')
                : t(
                    'gate_face_no_match_desc',
                    'No active Visitor Pass or Staff profile matched this face. Try again in better light or use QR Scan.'
                  ),
        }
      : null;

  const renderBody = () => {
    if (staffDoneMsg) {
      return (
        <View className="flex-1 bg-background px-6 justify-center items-center gap-4">
          <Icon as={CheckCircle2} size={56} className="text-success" />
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
                <Icon as={CheckCircle2} size={22} className="text-success me-2 shrink-0" />
                <Text className="text-base font-bold text-foreground" numberOfLines={1}>
                  {summary.visitorName}
                </Text>
              </View>
              <StatusBadge
                label={isExit
                    ? t('gate_face_match_inside', 'Inside • {percent}% Match', { percent: pct })
                    : t('gate_face_match', '{percent}% Match', { percent: pct })}
                variant={isExit ? 'warning' : 'success'}
                size="sm"
              />
            </View>
            <View className="pt-2 border-t border-border">
              <DetailRow label={t('category', 'Category')} value={isExit ? 'Currently Inside (Check-Out)' : 'Visitor Pass (Check-In)'} />
              <DetailRow label={t('pass_type', 'Pass Type')} value={summary.passType} />
              {summary.code ? <DetailRow label={t('pass_code', 'Pass Code')} value={summary.code} /> : null}
              {summary.phone ? <DetailRow label={t('phone', 'Phone')} value={summary.phone} /> : null}
              {summary.validUntil ? (
                <DetailRow label={t('valid_until', 'Valid Until')} value={new Date(summary.validUntil).toLocaleString()} isLast />
              ) : null}
            </View>
          </View>
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={submitting} onPress={resetState}>
              <Icon as={RefreshCcw} size={15} className="text-foreground me-1.5" />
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
              <StatusBadge label={t('gate_face_match', '{percent}% Match', { percent: pct })} variant="success" size="sm" />
            </View>
          </View>
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={submitting} onPress={resetState}>
              <Icon as={RefreshCcw} size={15} className="text-foreground me-1.5" />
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

    const frameGuidance: FaceGuidance = refusal
      ? 'error'
      : guidanceState === 'scanning' || guidanceState === 'matched'
        ? 'scanning'
        : guidanceState === 'hint' || guidanceState === 'error'
          ? 'hint'
          : 'idle';

    return (
      <View className="flex-1 overflow-hidden">
        <CameraView
          ref={cameraRef}
          style={{ flex: 1 }}
          facing={facing}
          pictureSize={CAPTURE_SIZE}
          enableTorch={torchOn}
          onCameraReady={() => setCameraReady(true)}
        />
        <FaceScanFrame
          guidance={frameGuidance}
          message={refusal ? refusal.title : guidanceMessage}
          probing={refusal ? false : isProbing}
        />
      </View>
    );
  };

  const showCameraControls = !result?.matched && !staffDoneMsg && permission?.granted;

  // While the camera is live it fills the screen and the controls float over it.
  const cameraMode = Boolean(showCameraControls);

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-black">
        {cameraMode ? <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>{renderBody()}</View> : null}

        <View
          className={`z-10 flex-row items-center justify-between gap-3 px-4 pb-3 ${cameraMode ? '' : 'bg-black'}`}
          style={{ paddingTop: Math.max(insets.top + 8, 24) }}
        >
          <GlassIconButton onPress={onClose} label={t('close', 'Close')}>
            <X size={20} color="#ffffff" />
          </GlassIconButton>
          <View className="min-w-0 flex-1 items-center">
            <Text numberOfLines={1} className="text-base font-bold tracking-tight text-white">{t('gate_face_scan', 'Face Scan')}</Text>
            <Text numberOfLines={1} className="text-2xs font-semibold uppercase tracking-widest text-white/60">
              {t('visitors_and_staff', 'Visitors & Staff')}
            </Text>
          </View>
          {cameraMode ? (
            <View className="flex-row items-center gap-2">
              <GlassIconButton onPress={() => setTorchOn((p) => !p)} label={t('toggle_flash', 'Toggle flash')} active={torchOn}>
                {torchOn ? <Zap size={18} color="#101D35" fill="#101D35" /> : <ZapOff size={18} color="#ffffff" />}
              </GlassIconButton>
              <GlassIconButton
                onPress={() => {
                  // iOS reports onCameraReady only once per mounted view, not again after a lens switch.
                  if (Platform.OS !== 'ios') setCameraReady(false);
                  setTorchOn(false);
                  setFacing((f) => (f === 'front' ? 'back' : 'front'));
                }}
                label={t('switch_camera', 'Switch camera')}
              >
                <SwitchCamera size={19} color="#ffffff" />
              </GlassIconButton>
            </View>
          ) : (
            <View className="h-11 w-11" />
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
              <Text className="text-sm font-bold text-[#FFB4B4]">
                {t('blacklist_lookalike_warning', 'Resembles a restricted visitor - verify ID')}
              </Text>
              <Text className="text-xs text-foreground" numberOfLines={2}>
                {result.blacklistWarning.name}: {result.blacklistWarning.reason}
              </Text>
            </View>
          </View>
        ) : null}
        <View className="flex-1">{cameraMode ? null : renderBody()}</View>

        {refusal && cameraMode ? (
          <View className="px-4" style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}>
            <View
              accessibilityRole="alert"
              className="gap-3 overflow-hidden rounded-3xl border border-danger/50 p-4"
            >
              <BlurView intensity={50} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
              <View className="flex-row items-start gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-danger/20">
                  <XCircle size={22} color="#F87171" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-base font-bold text-white">{refusal.title}</Text>
                  <Text className="mt-0.5 text-xs font-medium text-white/75">{refusal.message}</Text>
                </View>
              </View>
              <View className="flex-row gap-3">
                <Button variant="default" className="flex-1" onPress={resetState}>
                  <Icon as={RefreshCcw} size={15} className="text-primary-foreground me-1.5" />
                  <Text className="text-sm font-semibold text-primary-foreground">{t('try_again', 'Try Again')}</Text>
                </Button>
                {onFallbackToQr ? (
                  <Button
                    variant="outline"
                    className="flex-1 border-white/30 bg-transparent"
                    onPress={() => {
                      onClose();
                      onFallbackToQr();
                    }}
                  >
                    <QrCode size={15} color="#ffffff" style={{ marginEnd: 6 }} />
                    <Text className="text-sm font-semibold text-white">{t('use_qr_instead', 'Use QR Scan')}</Text>
                  </Button>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        {!result && !staffDoneMsg && !rejection ? (
          <View
            className={`items-center gap-4 px-6 pt-4 ${cameraMode ? '' : 'bg-black'}`}
            style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}
          >
            {faceDown ? (
              <FaceScanUnavailable
                onRetry={resetState}
                onUseQr={
                  onFallbackToQr
                    ? () => {
                        onClose();
                        onFallbackToQr();
                      }
                    : undefined
                }
              />
            ) : error ? (
              <View className="w-full overflow-hidden rounded-2xl border border-danger/50 px-3.5 py-2.5">
                <BlurView intensity={40} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
                <Text className="text-center text-xs font-semibold text-[#FFB4B4]">{error}</Text>
              </View>
            ) : null}
            {cameraMode && !faceDown ? (
              <Pressable
                onPress={toggleAutoScan}
                accessibilityRole="button"
                accessibilityLabel={autoScanEnabled ? t('pause_auto_scan', 'Pause Auto Scan') : t('resume_auto_scan', 'Resume Auto Scan')}
                className="h-12 flex-row items-center gap-2.5 overflow-hidden rounded-full border border-white/20 px-6 active:opacity-80"
              >
                <BlurView intensity={40} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
                {isProbing ? (
                  <ActivityIndicator color="#34D399" size="small" />
                ) : (
                  <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: autoScanEnabled ? '#34D399' : '#94A3B8' }} />
                )}
                <Text className="text-sm font-bold text-white">
                  {autoScanEnabled ? t('auto_scanning', 'Scanning automatically') : t('tap_to_resume', 'Paused · Tap to resume')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

export default GateFaceScanModal;
