import React from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { ScanFace } from 'lucide-react-native';
import { TextInput } from '@/components/forms/TextInput';
import { ScanResultSheet } from '@/components/hardware/ScanResultSheet';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { VisitorPassDetailsModal } from '@/src/features/visitor/components/VisitorPassDetailsModal';
import { GateFaceScanModal } from '@/src/features/visitor/components/guard/GateFaceScanModal';
import { GuardInitiateWalkInModal } from '@/src/features/visitor/components/guard/GuardInitiateWalkInModal';
import { GuardQRScannerModal } from '@/src/features/visitor/components/guard/GuardQRScannerModal';
import { VisitorFaceVerifyModal } from '@/src/features/visitor/components/guard/VisitorFaceVerifyModal';
import type { GateConsole } from '@/src/features/visitor/hooks/useGateConsole';
import { useTranslation } from '@/src/utils/i18n';

/** Every sheet and full-screen scanner the gate desk opens. */
export function GateConsoleModals({ gate }: { gate: GateConsole }) {
  const { t } = useTranslation();
  const {
    passes,
    activePass,
    walkInSettings,
    processPreApproved,
    checkoutVisitor,
    activeOrgId,
    openQrScanner,
    closeQrScanner,
    loadData,
    isStaffResult,
    handleVerifyPass,
    handleStaffAttendanceAction,
    handleAdmitVisitor,
    handleCheckOutFromConsole,
    setPassCode,
    loading,
    admitLoading,
    detailsModalOpen,
    setDetailsModalOpen,
    scanResultSheetOpen,
    setScanResultSheetOpen,
    scanResult,
    isInsideAction,
    staffScan,
    groupCheckoutLogId,
    groupAdmitAllowed,
    walkInModalOpen,
    setWalkInModalOpen,
    qrScannerOpen,
    faceScannerOpen,
    setFaceScannerOpen,
    visitorFaceVerifyOpen,
    setVisitorFaceVerifyOpen,
    visitorFacePickerOpen,
    setVisitorFacePickerOpen,
    visitorFaceFilter,
    setVisitorFaceFilter,
    selectedFacePass,
    setSelectedFacePass,
    walkInLoading,
  } = gate;

  return (
    <>
      {/* Hardware / Verification Scan Result Sheet with Admit / Checkout Action */}
      <ScanResultSheet
        visible={scanResultSheetOpen}
        result={scanResult}
        loading={admitLoading}
        primaryActionLabel={
          isStaffResult
            ? t('staff_check_in', 'Check In')
            : isInsideAction
            ? t('gate_check_out', 'Gate Check-Out')
            : t('confirm_gate_entry', 'Confirm Gate Entry')
        }
        secondaryActionLabel={isStaffResult ? t('scan_next_pass', 'Scan Next Pass') : t('dismiss', 'Dismiss')}
        onPrimaryAction={
          isStaffResult
            ? () => handleStaffAttendanceAction('ENTRY')
            : isInsideAction
            ? handleCheckOutFromConsole
            : groupAdmitAllowed
            ? handleAdmitVisitor
            : undefined
        }
        primaryActionDisabled={isStaffResult && !staffScan?.lookup.canCheckIn}
        extraActionLabel={
          isStaffResult
            ? t('staff_check_out', 'Check Out')
            : groupCheckoutLogId
            ? t('gate_check_out', 'Gate Check-Out')
            : !isInsideAction && scanResult?.metadata?.passId
            ? t('verify_visitor_face', 'Verify Visitor Face')
            : undefined
        }
        onExtraAction={
          isStaffResult
            ? () => handleStaffAttendanceAction('EXIT')
            : groupCheckoutLogId
            ? handleCheckOutFromConsole
            : !isInsideAction && scanResult?.metadata?.passId
            ? () => {
                setScanResultSheetOpen(false);
                setVisitorFaceVerifyOpen(true);
              }
            : undefined
        }
        extraActionDisabled={isStaffResult && !staffScan?.lookup.canCheckOut}
        onSecondaryAction={() => setScanResultSheetOpen(false)}
        onClose={() => setScanResultSheetOpen(false)}
      />

      {/* Verification Details Modal for Resident Review / Revocation */}
      <VisitorPassDetailsModal
        visible={detailsModalOpen}
        pass={activePass}
        onClose={() => setDetailsModalOpen(false)}
      />

      {/* Guard Walk-in Form Modal */}
      <GuardInitiateWalkInModal
        visible={walkInModalOpen}
        loading={walkInLoading}
        maxDestinations={walkInSettings.maxDestinations}
        onClose={() => setWalkInModalOpen(false)}
        onSubmit={async (data) => {
          await gate.handleWalkInSubmit(data);
        }}
      />

      {/* Camera QR Scanner Modal */}
      <GuardQRScannerModal
        visible={qrScannerOpen}
        onClose={closeQrScanner}
        onVerifyCode={(code) => {
          setPassCode(code);
          return handleVerifyPass(code, true);
        }}
      />

      {/* Unified Gate Face Scan Modal (Visitors + Staff) */}
      <GateFaceScanModal
        visible={faceScannerOpen}
        onClose={() => setFaceScannerOpen(false)}
        onAdmitVisitor={async ({ passId, code, faceVerificationToken }) => {
          await processPreApproved({
            passId,
            code,
            orgId: activeOrgId,
            gateName: t('default_gate_name', 'Main gate'),
            faceVerificationToken,
          });
          loadData();
        }}
        onCheckoutVisitor={async (logId) => {
          await checkoutVisitor(logId);
          loadData();
        }}
        onStaffAttendanceRecorded={() => loadData()}
        onFallbackToQr={() => {
          setFaceScannerOpen(false);
          openQrScanner();
        }}
      />

      {/* 1-to-1 Visitor Pass Face Verification Picker */}
      <BottomSheet
        visible={visitorFacePickerOpen}
        onClose={() => setVisitorFacePickerOpen(false)}
        title={t('select_visitor_pass_face', 'Select Visitor Pass for Face Check')}
      >
        <View className="px-4 pb-6 gap-3">
          <TextInput
            value={visitorFaceFilter}
            onChangeText={setVisitorFaceFilter}
            placeholder={t('search_pass_or_visitor', 'Search visitor name or pass code...')}
          />
          <ScrollView className="max-h-72" showsVerticalScrollIndicator={false}>
            <View className="gap-2">
              {(Array.isArray(passes) ? passes : [])
                .filter((p: any) => ['ACTIVE', 'PENDING'].includes(String(p?.status || '').toUpperCase()))
                .filter((p: any) => {
                  const q = visitorFaceFilter.trim().toLowerCase();
                  if (!q) return true;
                  const name = String(p?.visitorDetails?.name || p?.visitorName || '').toLowerCase();
                  const code = String(p?.shortKey || p?.code || '').toLowerCase();
                  return name.includes(q) || code.includes(q);
                })
                .slice(0, 15)
                .map((p: any) => {
                  const pid = p?._id || p?.id;
                  const pName = p?.visitorDetails?.name || p?.visitorName || 'Guest Visitor';
                  const pCode = p?.shortKey || p?.code || String(pid).slice(-6).toUpperCase();
                  return (
                    <TouchableOpacity
                      key={pid}
                      onPress={() => {
                        setSelectedFacePass({ passId: pid, code: pCode, visitorName: pName });
                        setVisitorFacePickerOpen(false);
                        setVisitorFaceVerifyOpen(true);
                      }}
                      className="p-3 rounded-xl bg-card border border-border flex-row items-center justify-between active:bg-secondary/60"
                    >
                      <View className="flex-1 min-w-0">
                        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                          {pName}
                        </Text>
                        <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                          {p?.passType || 'GUEST'} • {pCode}
                        </Text>
                      </View>
                      <Icon as={ScanFace} size={18} className="text-primary shrink-0 ms-2" />
                    </TouchableOpacity>
                  );
                })}
            </View>
          </ScrollView>
        </View>
      </BottomSheet>

      {/* 1-to-1 Visitor Pass Face Verification Modal */}
      <VisitorFaceVerifyModal
        visible={visitorFaceVerifyOpen}
        passId={selectedFacePass?.passId || scanResult?.metadata?.passId || null}
        visitorName={selectedFacePass?.visitorName || scanResult?.visitorName}
        onClose={() => {
          setVisitorFaceVerifyOpen(false);
          setSelectedFacePass(null);
        }}
        onVerifiedAdmit={async (faceVerificationToken) => {
          const targetPassId = selectedFacePass?.passId || scanResult?.metadata?.passId;
          const targetCode = selectedFacePass?.code || scanResult?.metadata?.code || scanResult?.bookingReference;
          await processPreApproved({
            passId: targetPassId,
            code: targetCode,
            orgId: activeOrgId,
            gateName: t('default_gate_name', 'Main gate'),
            faceVerificationToken,
          });
          loadData();
        }}
      />
    </>
  );
}
