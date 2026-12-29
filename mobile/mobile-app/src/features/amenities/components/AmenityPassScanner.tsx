import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { QRScannerModal } from '@/components/hardware/QRScannerModal';
import { ScanResultSheet } from '@/components/hardware/ScanResultSheet';
import { useTranslation } from '@/src/utils/i18n';
import { useSecurityScanner } from '../hooks/useSecurityScanner';
import { ReturnInspectionSheet } from './ReturnInspectionSheet';

/** iOS cannot open one modal while another is still closing. */
const SWAP_MS = 400;

/** The guard's amenity scanner: the camera and nothing else. An accepted pass shows its result, then the camera again. */
export function AmenityPassScanner({ onExit }: { onExit: () => void }) {
  const { t } = useTranslation();
  const {
    isResultModalOpen,
    checkingIn,
    scanResult,
    primaryActionLabel,
    runPrimaryAction,
    inspection,
    verifyScannedPass,
    openResultSheet,
    resetScanner,
  } = useSecurityScanner();
  const [cameraOpen, setCameraOpen] = useState(true);
  const openRef = useRef(true);
  const checkingRef = useRef(false);
  const showResultRef = useRef(false);
  const resultWasOpen = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const later = (work: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(work, SWAP_MS);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      // The next visit must not start with this visitor's answer.
      resetScanner();
    },
    [resetScanner]
  );

  useEffect(() => {
    if (resultWasOpen.current && !isResultModalOpen) {
      later(() => {
        openRef.current = true;
        setCameraOpen(true);
      });
    }
    resultWasOpen.current = isResultModalOpen;
  }, [isResultModalOpen]);

  const closeCamera = () => {
    openRef.current = false;
    setCameraOpen(false);
    if (showResultRef.current) {
      showResultRef.current = false;
      later(openResultSheet);
    } else if (!checkingRef.current) {
      onExit();
    }
    // Closed in the middle of a check: the pass may just have been used, so wait and show the answer.
  };

  const verify = async (code: string) => {
    checkingRef.current = true;
    try {
      const verdict = await verifyScannedPass(code);
      if (!openRef.current) later(openResultSheet);
      else if (verdict.ok) showResultRef.current = true;
      return verdict;
    } finally {
      checkingRef.current = false;
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-black">
      {checkingIn && !cameraOpen ? <ActivityIndicator size="large" className="text-white" /> : null}
      <QRScannerModal
        visible={cameraOpen}
        title={t('gate_amenity_scanner', 'Amenity scanner')}
        instruction={t('gate_hold_code', 'Hold the code inside the frame')}
        onClose={closeCamera}
        onVerifyCode={verify}
      />
      <ScanResultSheet
        visible={isResultModalOpen}
        onClose={resetScanner}
        result={scanResult}
        loading={checkingIn}
        onPrimaryAction={runPrimaryAction}
        primaryActionLabel={primaryActionLabel}
        onSecondaryAction={resetScanner}
        secondaryActionLabel={t('gate_scan_next', 'Scan Next Pass')}
      />
      <ReturnInspectionSheet
        visible={inspection.visible}
        onClose={inspection.onClose}
        onConfirm={inspection.onConfirm}
        depositAmount={inspection.depositAmount}
        reservationNumber={inspection.reservationNumber}
        loading={checkingIn}
        error={inspection.error}
      />
    </View>
  );
}
