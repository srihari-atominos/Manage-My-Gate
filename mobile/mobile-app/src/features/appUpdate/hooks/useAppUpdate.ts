import { useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { RootState, AppDispatch } from '../../../store/store';
import {
  checkAppUpdateThunk,
  dismissOptionalPrompt,
  setDownloadProgress,
  setDownloadComplete,
  resetUpdateStatus,
} from '../store/appUpdateSlice';
import inAppUpdateManager, { InAppUpdateKind, InAppUpdateStatus } from '../services/inAppUpdateManager';

// Minimum interval between background foreground checks (4 hours)
const FOREGROUND_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

export const useAppUpdate = () => {
  const dispatch = useDispatch<AppDispatch>();
  const appUpdateState = useSelector((state: RootState) => state.appUpdate);
  const appStateRef = useRef<AppStateStatus>(
    // RN 0.88 types `AppState.currentState` loosely (string | null | undefined).
    // 'unknown' is a valid AppStateStatus and does not match /inactive|background/,
    // so the resume-detection behaviour below is unchanged.
    (AppState.currentState as AppStateStatus | null | undefined) ?? 'unknown'
  );
  const initialCheckPerformedRef = useRef(false);
  const lastCheckedAtRef = useRef<number | null>(null);

  const {
    policy,
    isLoading,
    error,
    promptDismissed,
    lastCheckedAt,
    downloadProgress,
    isDownloading,
    isDownloaded,
    isOptionalModalVisible,
    isMandatoryModalVisible,
    storeUpdateAvailable,
    playStoreUpdateAvailable,
  } = appUpdateState;

  lastCheckedAtRef.current = lastCheckedAt;

  /**
   * Run update check with throttling
   */
  const checkNow = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && lastCheckedAtRef.current && now - lastCheckedAtRef.current < FOREGROUND_CHECK_INTERVAL_MS) {
        return;
      }
      dispatch(checkAppUpdateThunk());
    },
    [dispatch]
  );

  /**
   * Dismiss the optional prompt for this session
   */
  const dismissPrompt = useCallback(() => {
    dispatch(dismissOptionalPrompt());
  }, [dispatch]);

  /**
   * Start store update flow:
   * Google Play Flexible update on Android; Apple App Store redirect on iOS
   */
  const triggerUpdate = useCallback(
    async (kind: InAppUpdateKind = 'FLEXIBLE') => {
      dispatch(resetUpdateStatus());

      const handleStatusChange = (statusEvent: InAppUpdateStatus) => {
        if (statusEvent.status === 'DOWNLOADING') {
          dispatch(setDownloadProgress(statusEvent.progressPercent || 0));
        } else if (statusEvent.status === 'DOWNLOADED') {
          dispatch(setDownloadComplete());
        } else if (statusEvent.status === 'FAILED' || statusEvent.status === 'CANCELED') {
          dispatch(resetUpdateStatus());
        }
      };

      await inAppUpdateManager.startUpdate(kind, handleStatusChange, policy?.storeUrl);
    },
    [dispatch, policy?.storeUrl]
  );

  /**
   * Complete flexible update installation (app restarts)
   */
  const completeUpdate = useCallback(async () => {
    await inAppUpdateManager.completeFlexibleUpdate();
  }, []);

  /**
   * Direct user to the official App Store (iOS) or Google Play Store (Android) listing
   */
  const openStore = useCallback(async () => {
    await inAppUpdateManager.openStoreListing(policy?.storeUrl);
  }, [policy?.storeUrl]);

  /**
   * Backwards-compatible alias for existing callers
   */
  const openPlayStore = openStore;

  // Instant check on startup (short 300ms delay to let initial layout mount)
  useEffect(() => {
    if (initialCheckPerformedRef.current || Platform.OS === 'web') return;
    initialCheckPerformedRef.current = true;

    const startupTimer = setTimeout(() => {
      checkNow(false);
    }, 300);

    return () => clearTimeout(startupTimer);
  }, [checkNow]);

  // Re-check when returning to foreground
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        checkNow(false);
      }
      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [checkNow]);

  return {
    policy,
    isLoading,
    error,
    promptDismissed,
    downloadProgress,
    isDownloading,
    isDownloaded,
    isOptionalModalVisible,
    isMandatoryModalVisible,
    storeUpdateAvailable: storeUpdateAvailable || playStoreUpdateAvailable,
    playStoreUpdateAvailable: storeUpdateAvailable || playStoreUpdateAvailable,
    checkNow,
    dismissPrompt,
    triggerUpdate,
    completeUpdate,
    openStore,
    openPlayStore,
  };
};

export default useAppUpdate;
