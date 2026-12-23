import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceProbeOutcome } from './useStaffFace';
import type { IdentifyFaceResponse } from '../services/staffFaceService';
import type { StaffPhotoFile } from '../services/staffService';

/** Short settle time after the camera is ready, so the first frame is taken almost at once. */
export const FIRST_SCAN_DELAY_MS = 100;
/**
 * Pause between frames, on top of capture and network time (about one request a second in total).
 * Going lower risks the server's limit of 1500 requests per 15 minutes per guard.
 */
export const AUTO_SCAN_INTERVAL_MS = 400;
export const MAX_AUTO_SCAN_ATTEMPTS = 40;
/** Frames arrive quickly, so a stranger is refused only after several misses, not one bad angle. */
export const MAX_CONSECUTIVE_NO_MATCH = 3;
/**
 * The server judges every frame on its own and refuses a photo or screen each time. A live face can
 * still look like one for a frame (glare, motion, an odd angle), so the guard is only told "real face
 * only" after this many photo-looking frames in a row. Nothing is accepted in between.
 */
export const SPOOF_MESSAGE_AFTER = 4;
/** Faster follow-up frames while the person is doing a liveness step (e.g. turning their head). */
export const CHALLENGE_SCAN_INTERVAL_MS = 150;

export type AutoScanGuidanceState = 'idle' | 'scanning' | 'hint' | 'paused' | 'matched' | 'error';
export type AutoScanPausedReason = 'USER_PAUSED' | 'IDLE_TIMEOUT' | 'SERVICE_ERROR' | null;

type TranslateFn = (key: string, fallback: string) => string;

export interface UseAutoFaceScanOptions {
  visible: boolean;
  cameraReady: boolean;
  hasResult: boolean;
  isBusy: boolean;
  captureFrame: () => Promise<StaffPhotoFile | null>;
  probeIdentify: (photo: StaffPhotoFile) => Promise<FaceProbeOutcome>;
  onResult: (result: IdentifyFaceResponse) => void;
  onFatalError: (message: string) => void;
  /**
   * Optional: for a non-final result that is a liveness step, return the prompt to show.
   * The loop then keeps scanning quickly instead of counting it as a failed match.
   */
  getChallengePrompt?: (result: IdentifyFaceResponse) => string | null;
  t: TranslateFn;
}

const TRANSIENT_FRAMING_HINTS: Record<string, { key: string; fallback: string }> = {
  NO_FACE_DETECTED: { key: 'face_hint_position', fallback: 'Position face inside the oval' },
  FACE_TOO_SMALL: { key: 'face_hint_closer', fallback: 'Move closer to the camera' },
  POSE_NOT_FRONTAL: { key: 'face_hint_straight', fallback: 'Look straight at the camera' },
  // Sent by the gate scanner instead of POSE_NOT_FRONTAL while the head-turn step is running.
  TURNED_TOO_FAR: { key: 'face_hint_turned_too_far', fallback: 'Turn back a little' },
  BLURRY_IMAGE: { key: 'face_hint_steady', fallback: 'Hold steady...' },
  TOO_DARK: { key: 'face_hint_too_dark', fallback: 'Too dark — try enabling flash' },
  TOO_BRIGHT: { key: 'face_hint_too_bright', fallback: 'Too bright — avoid direct backlight' },
  MULTIPLE_FACES_DETECTED: { key: 'face_hint_one_person', fallback: 'Only one person in frame' },
  SPOOF_DETECTED: { key: 'face_hint_real_face', fallback: 'Real face only. Photos and screens are not accepted' },
  FACE_CHALLENGE_EXPIRED: { key: 'face_hint_start_over', fallback: 'Look straight at the camera to start again' },
};

const FATAL_SERVICE_CODES = new Set(['FACE_SERVICE_UNAVAILABLE', 'MODEL_NOT_READY']);

/**
 * Sequential auto face-detection controller for Expo Go (`expo-camera`).
 * Polls frames at a fixed interval after the previous probe settles, translates
 * transient framing codes into calm live hints, and pauses on fatal errors or idle timeout.
 */
export function useAutoFaceScan({
  visible,
  cameraReady,
  hasResult,
  isBusy,
  captureFrame,
  probeIdentify,
  onResult,
  onFatalError,
  getChallengePrompt,
  t,
}: UseAutoFaceScanOptions) {
  const [autoScanEnabled, setAutoScanEnabled] = useState(true);
  const [pausedReason, setPausedReason] = useState<AutoScanPausedReason>(null);
  const [isProbing, setIsProbing] = useState(false);
  const [guidanceState, setGuidanceState] = useState<AutoScanGuidanceState>('idle');
  const [guidanceMessage, setGuidanceMessage] = useState<string>(() =>
    t('auto_face_detecting', 'Auto-detecting face...')
  );
  // Bumped on every reset so the scan loop restarts even when no other dependency changes.
  const [runId, setRunId] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionRef = useRef(0);
  const attemptsRef = useRef(0);
  const noMatchStreakRef = useRef(0);
  const probingRef = useRef(false);
  const spoofStreakRef = useRef(0);

  const tRef = useRef(t);
  tRef.current = t;
  const captureFrameRef = useRef(captureFrame);
  captureFrameRef.current = captureFrame;
  const probeIdentifyRef = useRef(probeIdentify);
  probeIdentifyRef.current = probeIdentify;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const onFatalErrorRef = useRef(onFatalError);
  onFatalErrorRef.current = onFatalError;
  const getChallengePromptRef = useRef(getChallengePrompt);
  getChallengePromptRef.current = getChallengePrompt;

  const clearScheduledTick = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetAutoScan = useCallback(() => {
    sessionRef.current += 1;
    clearScheduledTick();
    probingRef.current = false;
    attemptsRef.current = 0;
    noMatchStreakRef.current = 0;
    spoofStreakRef.current = 0;
    setIsProbing(false);
    setAutoScanEnabled(true);
    setPausedReason(null);
    setGuidanceState('scanning');
    setGuidanceMessage(tRef.current('auto_face_detecting', 'Auto-detecting face...'));
    setRunId((id) => id + 1);
  }, [clearScheduledTick]);

  const pauseAutoScan = useCallback(
    (reason: Exclude<AutoScanPausedReason, null> = 'USER_PAUSED', customMessage?: string) => {
      sessionRef.current += 1;
      clearScheduledTick();
      probingRef.current = false;
      setIsProbing(false);
      setAutoScanEnabled(false);
      setPausedReason(reason);
      setGuidanceState(reason === 'SERVICE_ERROR' ? 'error' : 'paused');
      setGuidanceMessage(
        customMessage ||
          (reason === 'IDLE_TIMEOUT'
            ? tRef.current('auto_face_paused_idle', 'Auto-scan paused. Tap Resume or capture manually.')
            : tRef.current('auto_face_paused', 'Auto-scan paused'))
      );
    },
    [clearScheduledTick]
  );

  const resumeAutoScan = useCallback(() => {
    sessionRef.current += 1;
    clearScheduledTick();
    probingRef.current = false;
    attemptsRef.current = 0;
    noMatchStreakRef.current = 0;
    setIsProbing(false);
    setAutoScanEnabled(true);
    setPausedReason(null);
    setGuidanceState('scanning');
    setGuidanceMessage(tRef.current('auto_face_detecting', 'Auto-detecting face...'));
  }, [clearScheduledTick]);

  const toggleAutoScan = useCallback(() => {
    if (autoScanEnabled) {
      pauseAutoScan('USER_PAUSED');
    } else {
      resumeAutoScan();
    }
  }, [autoScanEnabled, pauseAutoScan, resumeAutoScan]);

  useEffect(() => {
    if (!visible) {
      sessionRef.current += 1;
      clearScheduledTick();
      probingRef.current = false;
      setIsProbing(false);
      return;
    }
    resetAutoScan();
  }, [visible, clearScheduledTick, resetAutoScan]);

  useEffect(() => {
    const canRun = visible && cameraReady && autoScanEnabled && !pausedReason && !hasResult && !isBusy;
    if (!canRun) {
      clearScheduledTick();
      return;
    }

    let cancelled = false;
    const activeSession = sessionRef.current;

    const scheduleNext = (delayMs: number = AUTO_SCAN_INTERVAL_MS) => {
      clearScheduledTick();
      if (cancelled || sessionRef.current !== activeSession) return;
      timerRef.current = setTimeout(() => {
        void runProbe();
      }, delayMs);
    };

    const runProbe = async () => {
      if (cancelled || sessionRef.current !== activeSession) return;
      // A probe started before an interruption (e.g. a manual capture) may still be in flight:
      // wait for it instead of silently ending the loop.
      if (probingRef.current) {
        scheduleNext();
        return;
      }

      if (attemptsRef.current >= MAX_AUTO_SCAN_ATTEMPTS) {
        pauseAutoScan('IDLE_TIMEOUT');
        return;
      }

      probingRef.current = true;
      setIsProbing(true);
      attemptsRef.current += 1;

      try {
        const photo = await captureFrameRef.current();
        if (cancelled || sessionRef.current !== activeSession) return;

        if (!photo) {
          scheduleNext();
          return;
        }

        const outcome = await probeIdentifyRef.current(photo);
        if (cancelled || sessionRef.current !== activeSession) return;

        if (outcome.errorCode !== 'SPOOF_DETECTED') spoofStreakRef.current = 0;

        if (outcome.ok && outcome.result) {
          const res = outcome.result;
          // PASS_NOT_USABLE: the face was recognised, so scanning again won't change the answer.
          const isFinal =
            res.matched || res.ambiguous || res.reason === 'NO_ENROLLED_PROFILES' || res.reason === 'PASS_NOT_USABLE';
          if (isFinal) {
            clearScheduledTick();
            setGuidanceState('matched');
            setGuidanceMessage(tRef.current('face_detected', 'Face detected'));
            onResultRef.current(res);
            return;
          }

          const challengePrompt = getChallengePromptRef.current?.(res) ?? null;
          if (challengePrompt) {
            // A liveness step is progress, not a miss. Frames waiting for the turn are free; each new
            // challenge still costs an attempt, so a photo that can never pass still times out.
            noMatchStreakRef.current = 0;
            if ((res as any).reason === 'TURN_MORE') attemptsRef.current = Math.max(0, attemptsRef.current - 1);
            setGuidanceState('scanning');
            setGuidanceMessage(challengePrompt);
            scheduleNext(CHALLENGE_SCAN_INTERVAL_MS);
            return;
          }

          noMatchStreakRef.current += 1;
          if (noMatchStreakRef.current >= MAX_CONSECUTIVE_NO_MATCH) {
            clearScheduledTick();
            setGuidanceState('hint');
            onResultRef.current(res);
            return;
          }

          setGuidanceState('hint');
          setGuidanceMessage(tRef.current('face_hint_retrying', 'Checking again — hold still...'));
          scheduleNext(CHALLENGE_SCAN_INTERVAL_MS);
          return;
        }

        const code = outcome.errorCode || '';
        const status = outcome.statusCode;

        if (TRANSIENT_FRAMING_HINTS[code]) {
          noMatchStreakRef.current = 0;
          let hint = TRANSIENT_FRAMING_HINTS[code];
          if (code === 'SPOOF_DETECTED') {
            spoofStreakRef.current += 1;
            // One or two odd frames: keep it calm and look again straight away.
            if (spoofStreakRef.current < SPOOF_MESSAGE_AFTER) {
              hint = { key: 'face_hint_retrying', fallback: 'Checking again — hold still...' };
              setGuidanceState('scanning');
              setGuidanceMessage(tRef.current(hint.key, hint.fallback));
              scheduleNext(CHALLENGE_SCAN_INTERVAL_MS);
              return;
            }
          }
          setGuidanceState('hint');
          setGuidanceMessage(tRef.current(hint.key, hint.fallback));
          if (attemptsRef.current >= MAX_AUTO_SCAN_ATTEMPTS) {
            pauseAutoScan('IDLE_TIMEOUT');
            return;
          }
          scheduleNext();
          return;
        }

        const isFatal =
          status === 429 ||
          status === 503 ||
          status === 401 ||
          status === 403 ||
          !status ||
          FATAL_SERVICE_CODES.has(code);

        if (isFatal) {
          const errMsg =
            status === 429
              ? tRef.current('face_rate_limited', 'Too many scan attempts. Please wait a moment or use QR pass.')
              : outcome.message || tRef.current('face_scan_failed', 'Face recognition is unavailable. Use QR pass instead.');
          pauseAutoScan('SERVICE_ERROR', errMsg);
          onFatalErrorRef.current(errMsg);
          return;
        }

        if (attemptsRef.current >= MAX_AUTO_SCAN_ATTEMPTS) {
          pauseAutoScan('IDLE_TIMEOUT');
          return;
        }
        setGuidanceState('hint');
        setGuidanceMessage(outcome.message || tRef.current('face_hint_position', 'Position face inside the oval'));
        scheduleNext();
      } finally {
        if (sessionRef.current === activeSession) {
          probingRef.current = false;
          setIsProbing(false);
        }
      }
    };

    scheduleNext(FIRST_SCAN_DELAY_MS);

    return () => {
      cancelled = true;
      clearScheduledTick();
    };
  }, [
    visible,
    cameraReady,
    autoScanEnabled,
    pausedReason,
    hasResult,
    isBusy,
    runId,
    clearScheduledTick,
    pauseAutoScan,
  ]);

  return {
    autoScanEnabled,
    pausedReason,
    isProbing,
    guidanceState,
    guidanceMessage,
    toggleAutoScan,
    resumeAutoScan,
    pauseAutoScan,
    resetAutoScan,
  };
}

export default useAutoFaceScan;
