import { renderHook, act } from '@testing-library/react-native';
import {
  useAutoFaceScan,
  AUTO_SCAN_INTERVAL_MS,
  CHALLENGE_SCAN_INTERVAL_MS,
  MAX_AUTO_SCAN_ATTEMPTS,
  SPOOF_MESSAGE_AFTER,
} from '../hooks/useAutoFaceScan';

const t = (_key: string, fallback: string) => fallback;

const mockPhoto = {
  uri: 'file:///tmp/probe.jpg',
  name: 'probe.jpg',
  type: 'image/jpeg',
};

describe('useAutoFaceScan', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('captures sequentially and stops immediately when a staff face matches', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue({
      ok: true,
      result: {
        matched: true,
        ambiguous: false,
        confidence: 0.72,
        technician: { _id: 'tech-1', name: 'Ramesh' },
        faceVerificationToken: 'FACE:tok',
      },
    });
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult,
        onFatalError,
        t,
      })
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });

    expect(captureFrame).toHaveBeenCalledTimes(1);
    expect(probeIdentify).toHaveBeenCalledWith(mockPhoto);
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ matched: true, faceVerificationToken: 'FACE:tok' })
    );
    expect(onFatalError).not.toHaveBeenCalled();
    expect(result.current.guidanceState).toBe('matched');
  });

  it('maps transient framing codes to live hints without triggering fatal errors', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        statusCode: 400,
        errorCode: 'NO_FACE_DETECTED',
        message: 'No face detected in the image.',
      })
      .mockResolvedValueOnce({
        ok: false,
        statusCode: 400,
        errorCode: 'TOO_DARK',
        message: 'Image is too dark.',
      });
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult,
        onFatalError,
        t,
      })
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
    expect(result.current.guidanceState).toBe('hint');
    expect(result.current.guidanceMessage).toBe('Position face inside the oval');
    expect(onFatalError).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
    expect(result.current.guidanceMessage).toBe('Too dark — try enabling flash');
    expect(result.current.autoScanEnabled).toBe(true);
    expect(onFatalError).not.toHaveBeenCalled();
  });

  it('pauses auto-scan and invokes onFatalError on 503 or 429', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue({
      ok: false,
      statusCode: 503,
      errorCode: 'FACE_SERVICE_UNAVAILABLE',
      message: 'Face recognition service is unreachable.',
    });
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult,
        onFatalError,
        t,
      })
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });

    expect(result.current.autoScanEnabled).toBe(false);
    expect(result.current.pausedReason).toBe('SERVICE_ERROR');
    expect(onFatalError).toHaveBeenCalledWith('Face recognition service is unreachable.');

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS * 3);
    });
    expect(captureFrame).toHaveBeenCalledTimes(1);
  });

  it('auto-pauses after MAX_AUTO_SCAN_ATTEMPTS idle frames and can resume', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue({
      ok: false,
      statusCode: 400,
      errorCode: 'NO_FACE_DETECTED',
      message: 'No face detected.',
    });
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult,
        onFatalError,
        t,
      })
    );

    for (let i = 0; i < MAX_AUTO_SCAN_ATTEMPTS; i += 1) {
      await act(async () => {
        jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
      });
    }

    expect(captureFrame).toHaveBeenCalledTimes(MAX_AUTO_SCAN_ATTEMPTS);
    expect(result.current.autoScanEnabled).toBe(false);
    expect(result.current.pausedReason).toBe('IDLE_TIMEOUT');

    await act(async () => {
      result.current.resumeAutoScan();
    });

    expect(result.current.autoScanEnabled).toBe(true);
    expect(result.current.pausedReason).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
    expect(captureFrame).toHaveBeenCalledTimes(MAX_AUTO_SCAN_ATTEMPTS + 1);
  });

  it('ignores late in-flight responses when modal closes', async () => {
    let resolveProbe!: (value: any) => void;
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveProbe = resolve;
        })
    );
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { rerender } = await renderHook(
      ({ visible }: { visible: boolean }) =>
        useAutoFaceScan({
          visible,
          cameraReady: true,
          hasResult: false,
          isBusy: false,
          captureFrame,
          probeIdentify,
          onResult,
          onFatalError,
          t,
        }),
      { initialProps: { visible: true } }
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });

    expect(probeIdentify).toHaveBeenCalledTimes(1);

    await act(async () => {
      await rerender({ visible: false });
    });

    await act(async () => {
      resolveProbe({
        ok: true,
        result: { matched: true, ambiguous: false, technician: { _id: 't1', name: 'Late' } },
      });
    });

    expect(onResult).not.toHaveBeenCalled();
  });

  it('does not reset SERVICE_ERROR pause when parent re-renders with new t/callback references', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue({
      ok: false,
      statusCode: undefined,
      message: 'Network Error',
    });
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { result, rerender } = await renderHook(
      ({ translate }: { translate: (k: string, f: string) => string }) =>
        useAutoFaceScan({
          visible: true,
          cameraReady: true,
          hasResult: false,
          isBusy: false,
          captureFrame,
          probeIdentify,
          onResult,
          onFatalError,
          t: translate,
        }),
      { initialProps: { translate: (_k: string, f: string) => f } }
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });

    expect(result.current.pausedReason).toBe('SERVICE_ERROR');
    expect(captureFrame).toHaveBeenCalledTimes(1);

    await act(async () => {
      await rerender({ translate: (_k: string, f: string) => f });
    });

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS * 3);
    });

    expect(result.current.pausedReason).toBe('SERVICE_ERROR');
    expect(captureFrame).toHaveBeenCalledTimes(1);
  });

  const noFace = { ok: false, statusCode: 400, errorCode: 'NO_FACE_DETECTED', message: 'No face detected.' };
  const tick = async () => {
    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
  };

  it('keeps scanning after resetAutoScan when no other input changes (iOS camera switch)', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue(noFace);
    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult: jest.fn(),
        onFatalError: jest.fn(),
        t,
      })
    );

    await tick();
    await act(async () => {
      result.current.resetAutoScan();
    });
    await tick();

    expect(captureFrame).toHaveBeenCalledTimes(2);
  });

  it('resumes the loop when a manual capture interrupts a slow in-flight probe', async () => {
    let resolveSlowProbe!: (value: any) => void;
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveSlowProbe = resolve)))
      .mockResolvedValue(noFace);
    const onResult = jest.fn();
    const onFatalError = jest.fn();

    const { rerender } = await renderHook(
      ({ isBusy }: { isBusy: boolean }) =>
        useAutoFaceScan({
          visible: true,
          cameraReady: true,
          hasResult: false,
          isBusy,
          captureFrame,
          probeIdentify,
          onResult,
          onFatalError,
          t,
        }),
      { initialProps: { isBusy: false } }
    );

    await tick();
    await act(async () => {
      await rerender({ isBusy: true });
    });
    await act(async () => {
      await rerender({ isBusy: false });
    });
    await tick(); // the old probe is still pending here
    await act(async () => {
      resolveSlowProbe(noFace);
    });
    await tick();

    expect(captureFrame).toHaveBeenCalledTimes(2);
  });

  it('shows the head-turn prompt, scans faster, and releases only the confirmed match', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const challenge = { token: 'FCHAL:x', direction: 'LEFT' };
    const probeIdentify = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, result: { matched: false, reason: 'LIVENESS_CHALLENGE', challenge } })
      .mockResolvedValueOnce({ ok: true, result: { matched: false, reason: 'TURN_MORE', challenge } })
      .mockResolvedValueOnce({ ok: true, result: { matched: false, reason: 'TURN_MORE', challenge } })
      .mockResolvedValueOnce({
        ok: true,
        result: { matched: true, livenessPassed: true, kind: 'STAFF', technician: { _id: 't1', name: 'Ramesh' } },
      });
    const onResult = jest.fn();
    const getChallengePrompt = (res: any) =>
      res.reason === 'LIVENESS_CHALLENGE' || res.reason === 'TURN_MORE' ? `Turn ${res.challenge.direction}` : null;

    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult,
        onFatalError: jest.fn(),
        getChallengePrompt,
        t,
      })
    );

    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
    expect(result.current.guidanceMessage).toBe('Turn LEFT');
    expect(onResult).not.toHaveBeenCalled();

    // Follow-up frames come at the faster challenge pace, and TURN_MORE never ends the scan.
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        jest.advanceTimersByTime(CHALLENGE_SCAN_INTERVAL_MS);
      });
    }
    expect(probeIdentify).toHaveBeenCalledTimes(4);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ matched: true, livenessPassed: true }));
  });

  it('turns a spoof rejection into a calm hint and keeps scanning', async () => {
    const captureFrame = jest.fn().mockResolvedValue(mockPhoto);
    const probeIdentify = jest.fn().mockResolvedValue({
      ok: false,
      statusCode: 400,
      errorCode: 'SPOOF_DETECTED',
      message: 'This looks like a photo or a screen.',
    });
    const onFatalError = jest.fn();
    const { result } = await renderHook(() =>
      useAutoFaceScan({
        visible: true,
        cameraReady: true,
        hasResult: false,
        isBusy: false,
        captureFrame,
        probeIdentify,
        onResult: jest.fn(),
        onFatalError,
        t,
      })
    );
    await act(async () => {
      jest.advanceTimersByTime(AUTO_SCAN_INTERVAL_MS);
    });
    // A single photo-looking frame is not announced: a live face can look like one for a moment.
    expect(result.current.guidanceMessage).toBe('Checking again — hold still...');
    for (let i = 1; i < SPOOF_MESSAGE_AFTER; i += 1) {
      await act(async () => {
        jest.advanceTimersByTime(CHALLENGE_SCAN_INTERVAL_MS);
      });
    }
    expect(result.current.guidanceMessage).toBe('Real face only. Photos and screens are not accepted');
    expect(result.current.autoScanEnabled).toBe(true);
    expect(onFatalError).not.toHaveBeenCalled();
  });
});
