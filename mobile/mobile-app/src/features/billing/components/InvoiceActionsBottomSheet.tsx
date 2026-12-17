import React, { useState, useEffect, useMemo } from 'react';
import { View, Share, Alert, Pressable, Image as RNImage, Modal, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '@/src/utils/safeRouter';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import {
  Banknote,
  Landmark,
  Bell,
  FileText,
  QrCode,
  CreditCard,
  FileSpreadsheet,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react-native';
import { Invoice } from '../types';
import billingService from '../services/billingService';
import { getImageUrl } from '@/src/utils/imageUrl';

export interface InvoiceActionsBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onApproveOffline?: (invoiceId: string, options?: { amount?: number; settlementType?: 'FULL' | 'CUSTOM' }) => Promise<any>;
  onRejectOffline?: (invoiceId: string, reason: string) => Promise<any>;
  onSettleOfflineModal?: (invoice: Invoice) => void;
}

const getMethodMeta = (method?: string) => {
  const m = (method || 'BANK_TRANSFER').toUpperCase();
  switch (m) {
    case 'CHEQUE':
      return {
        label: 'Cheque Payment',
        icon: FileSpreadsheet,
        refLabel: 'Cheque #',
      };
    case 'UPI':
      return {
        label: 'UPI / QR Payment',
        icon: QrCode,
        refLabel: 'UPI / UTR Ref',
      };
    case 'DEMAND_DRAFT':
      return {
        label: 'Demand Draft (DD)',
        icon: CreditCard,
        refLabel: 'DD Number',
      };
    case 'CASH':
      return {
        label: 'Cash Payment',
        icon: Banknote,
        refLabel: 'Cash Receipt Ref',
      };
    case 'BANK_TRANSFER':
    case 'NEFT':
    default:
      return {
        label: 'Bank Transfer (NEFT/IMPS)',
        icon: Landmark,
        refLabel: 'Transaction Reference (UTR)',
      };
  }
};

const isImageProof = (url?: string | null) => {
  if (!url) return false;
  const clean = url.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.jpg') ||
    clean.endsWith('.jpeg') ||
    clean.endsWith('.png') ||
    clean.endsWith('.webp') ||
    clean.endsWith('.gif')
  );
};

export function InvoiceActionsBottomSheet({
  visible,
  onClose,
  invoice,
  onApproveOffline,
  onRejectOffline,
  onSettleOfflineModal,
}: InvoiceActionsBottomSheetProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [approvalMode, setApprovalMode] = useState<'FULL' | 'CUSTOM'>('FULL');
  const [customAmountStr, setCustomAmountStr] = useState<string>('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);

  // Derived figures
  const totalAmount = invoice?.totalDue ?? invoice?.amount ?? 0;
  const paidAmount = invoice?.paidAmount ?? 0;
  const remainingDue = (invoice as any)?.outstandingAmount !== undefined
    ? (invoice as any).outstandingAmount
    : Math.max(0, totalAmount - paidAmount);

  const submittedOfflineAmount = (invoice as any)?.offlineAmount ?? remainingDue;

  useEffect(() => {
    if (visible && invoice) {
      // If submitted amount is less than remaining due, default to custom amount prefilled with submitted amount
      if (submittedOfflineAmount > 0 && submittedOfflineAmount < remainingDue) {
        setApprovalMode('CUSTOM');
        setCustomAmountStr(String(submittedOfflineAmount));
      } else {
        setApprovalMode('FULL');
        setCustomAmountStr(remainingDue > 0 ? String(remainingDue) : '');
      }
      setShowConfirmModal(false);
      setShowRejectModal(false);
      setRejectReason('');
      setIsApproving(false);
      setIsRejecting(false);
      setIsSendingReminder(false);
      setPreviewProofUrl(null);
    }
  }, [visible, invoice, remainingDue, submittedOfflineAmount]);

  const amountToApprove = useMemo(() => {
    if (approvalMode === 'FULL') return remainingDue;
    const parsed = parseFloat(customAmountStr);
    return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  }, [approvalMode, customAmountStr, remainingDue]);

  const remainingAfterApproval = Math.max(0, remainingDue - amountToApprove);
  const willBeFullyPaid = remainingAfterApproval === 0;

  if (!invoice) return null;

  const invNo = invoice.invoiceNumber || invoice._id || '—';
  const unitStr = invoice.unitNumber ? `Villa ${invoice.unitNumber}` : '—';
  const residentStr = invoice.targetUser || 'Resident';

  const status = invoice.status || 'UNPAID';
  const isPendingVerification = status === 'VERIFICATION_PENDING';
  const isUnpaid = status === 'UNPAID' || status === 'OVERDUE' || status === 'PARTIALLY_PAID';
  const refStr = invoice.offlineReference || '—';
  const methodStr = (invoice.paymentMethod || 'BANK_TRANSFER').toUpperCase();
  const methodMeta = getMethodMeta(invoice.paymentMethod);
  const isCash = methodStr === 'CASH';

  const handleShareReceipt = async () => {
    try {
      await Share.share({
        title: `Invoice Statement #${invNo}`,
        message: `Nahom Statement #${invNo}\nUnit: ${unitStr}\nAmount: ₹${totalAmount.toLocaleString('en-IN')}\nStatus: ${status.replace(/_/g, ' ')}\nMethod: ${methodMeta.label}\nRef: ${refStr}`,
      });
    } catch (err: any) {
      Alert.alert('Share Failed', err.message || 'Unable to share statement.');
    }
  };

  const handleConfirmApprove = async () => {
    if (!onApproveOffline || !invoice._id || isApproving || amountToApprove <= 0) return;
    setIsApproving(true);
    try {
      await onApproveOffline(invoice._id, {
        amount: amountToApprove,
        settlementType: willBeFullyPaid ? 'FULL' : 'CUSTOM',
      });
      setIsApproving(false);
      setShowConfirmModal(false);
      onClose();
      Alert.alert(
        'Payment Verified & Recorded',
        `Settled ₹${amountToApprove.toLocaleString('en-IN')} via ${methodMeta.label} for Invoice #${invNo}. Status is now ${willBeFullyPaid ? 'PAID' : 'PARTIALLY_PAID'}.`
      );
    } catch (err: any) {
      setIsApproving(false);
      setShowConfirmModal(false);
      const isConflict = err?.statusCode === 409 || String(err).includes('409') || String(err).includes('already');
      Alert.alert(
        isConflict ? 'Already Processed' : 'Approval Failed',
        isConflict
          ? `Invoice #${invNo} has already been updated or settled by another administrator.`
          : (err?.message || err || 'Could not clear offline payment.')
      );
    }
  };

  const handleConfirmReject = async () => {
    if (!invoice._id || isRejecting) return;
    setIsRejecting(true);
    try {
      if (onRejectOffline) {
        await onRejectOffline(invoice._id, rejectReason.trim());
      }
      setIsRejecting(false);
      setShowRejectModal(false);
      onClose();
      Alert.alert('Submission Rejected', `Offline payment for Invoice #${invNo} has been rejected.`);
    } catch (err: any) {
      setIsRejecting(false);
      setShowRejectModal(false);
      Alert.alert('Rejection Failed', err?.message || err || 'Could not reject payment submission.');
    }
  };

  const handleSendInAppReminder = async () => {
    if (!invoice._id || isSendingReminder) return;
    setIsSendingReminder(true);
    try {
      await billingService.sendInvoiceReminder(invoice._id);
      setIsSendingReminder(false);
      Alert.alert(
        'Reminder Sent',
        `In-app notification reminder sent to ${residentStr} for Invoice #${invNo}.`
      );
    } catch (err: any) {
      setIsSendingReminder(false);
      Alert.alert('Reminder Failed', err?.message || err || 'Could not send reminder notification.');
    }
  };

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} title={`Invoice Review • #${invNo}`}>
        <View className="py-2 gap-4">

          {/* Pending Verification Notice */}
          {isPendingVerification ? (
            <View className="flex-row items-start gap-3 rounded-2xl bg-warning-soft p-3">
              <Icon as={methodMeta.icon} size={20} className="mt-0.5 text-warning" />
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-semibold text-foreground">
                  {`${methodMeta.label} Clearance Pending`}
                </Text>
                <Text className="mt-1 text-xs font-medium text-muted-foreground">
                  Resident submitted ₹{submittedOfflineAmount.toLocaleString('en-IN')} via {methodMeta.label} ({methodMeta.refLabel}: #{refStr}). Select settlement option below.
                </Text>
              </View>
            </View>
          ) : null}

          {/* Resident Submission Details & Proof Preview */}
          {isPendingVerification && (invoice.payerNotes || invoice.paymentScreenshot || invoice.offlineReference) ? (
            <View className="gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                Resident Submission Details
              </Text>

              {/* Reference & Method Row */}
              <View className="flex-row items-start justify-between gap-3">
                <View className="min-w-0 flex-1">
                  <Text className="text-2xs font-medium text-muted-foreground">{methodMeta.refLabel}</Text>
                  <Text className="mt-0.5 text-sm font-semibold text-foreground" numberOfLines={2}>{refStr}</Text>
                </View>
                <View className="min-w-0 flex-1 items-end">
                  <Text className="text-2xs font-medium text-muted-foreground">Payment Method</Text>
                  <Text className="mt-0.5 text-right text-sm font-semibold text-foreground" numberOfLines={2}>{methodMeta.label}</Text>
                </View>
              </View>

              {/* Payer Remarks Note */}
              {invoice.payerNotes ? (
                <View className="rounded-xl bg-muted p-3">
                  <Text className="mb-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                    Payer Description / Remarks
                  </Text>
                  <Text className="text-xs font-medium text-foreground">
                    {invoice.payerNotes}
                  </Text>
                </View>
              ) : null}

              {/* Attached Payment Proof Card */}
              {invoice.paymentScreenshot ? (
                <View className="gap-2">
                  <View className="h-px bg-border" />
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="min-w-0 flex-1 flex-row items-center gap-2">
                      <Icon as={FileText} size={16} className="text-primary" />
                      <Text className="shrink text-xs font-semibold text-foreground" numberOfLines={1}>Attached Proof of Payment</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() => {
                        const fullUrl = getImageUrl(invoice.paymentScreenshot);
                        if (isImageProof(invoice.paymentScreenshot)) {
                          setPreviewProofUrl(fullUrl);
                        } else {
                          Linking.openURL(fullUrl);
                        }
                      }}
                      className="min-h-[2.25rem] flex-row items-center gap-1 rounded-full bg-primary/10 px-3 active:opacity-80"
                    >
                      <Icon as={isImageProof(invoice.paymentScreenshot) ? Eye : ExternalLink} size={14} className="text-primary-ink" />
                      <Text className="text-xs font-semibold text-primary-ink">
                        {isImageProof(invoice.paymentScreenshot) ? 'Preview Proof' : 'Open Document'}
                      </Text>
                    </Pressable>
                  </View>

                  {isImageProof(invoice.paymentScreenshot) ? (
                    <Pressable
                      accessibilityRole="imagebutton"
                      accessibilityLabel="Tap to Zoom"
                      onPress={() => setPreviewProofUrl(getImageUrl(invoice.paymentScreenshot))}
                      className="mt-1 h-44 items-center justify-center overflow-hidden rounded-xl bg-muted active:opacity-90"
                    >
                      <RNImage
                        accessible accessibilityLabel="Payment proof screenshot"
                        source={{ uri: getImageUrl(invoice.paymentScreenshot) }}
                        className="w-full h-full"
                        resizeMode="cover"
                      />
                      <View className="absolute bottom-2 right-2 flex-row items-center gap-1 rounded-md bg-black/70 px-3 py-1">
                        <Icon as={Eye} size={12} className="text-white" />
                        <Text className="text-2xs font-semibold text-white">Tap to Zoom</Text>
                      </View>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => Linking.openURL(getImageUrl(invoice.paymentScreenshot))}
                      className="mt-1 min-h-touch flex-row items-center gap-3 rounded-xl bg-muted p-3 active:opacity-80"
                    >
                      <View className="h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                        <Icon as={FileText} size={20} className="text-primary" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                          {invoice.paymentScreenshot.split('/').pop() || 'Proof_Document.pdf'}
                        </Text>
                        <Text className="text-2xs font-medium text-muted-foreground">Attached Document • Tap to Open</Text>
                      </View>
                      <Icon as={ExternalLink} size={16} className="text-muted-foreground" />
                    </Pressable>
                  )}
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Admin Settlement Option Selector (for pending verification) */}
          {isPendingVerification ? (
            <View className="gap-3 rounded-2xl bg-muted p-4">
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                Requested Settlement Amount
              </Text>

              {/* Remaining calculation preview */}
              <View className="flex-row items-end justify-between gap-3">
                <View className="min-w-0 flex-1">
                  <Text className="text-xs font-medium text-muted-foreground">Clearing Amount</Text>
                  <Text
                    className="mt-0.5 text-2xl font-extrabold tracking-tight text-foreground"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    ₹{amountToApprove.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View className="min-w-0 flex-1 items-end">
                  <Text className="text-right text-xs font-medium text-muted-foreground">Remaining Dues After Approval</Text>
                  <Text className={`mt-0.5 text-right text-sm font-semibold ${remainingAfterApproval > 0 ? 'text-warning' : 'text-success'}`}>
                    ₹{remainingAfterApproval.toLocaleString('en-IN')} ({willBeFullyPaid ? 'PAID' : 'PARTIAL'})
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Detailed Invoice & Payment Section */}
          <DetailSection title="Transaction Details">
            <DetailRow
              label="Assessment Purpose"
              value={invoice.assessmentName || (invoice as any).snapshot?.assessmentName || 'Monthly Maintenance Assessment'}
            />
            <DetailRow label="Unit & Resident" value={`${unitStr} (${residentStr})`} />
            <DetailRow label="Billing Period" value={invoice.billingPeriodString || 'Current'} />
            <DetailRow label="Invoice Total" value={`₹${totalAmount.toLocaleString('en-IN')}`} />
            {paidAmount > 0 ? (
              <DetailRow label="Paid Amount" value={`₹${paidAmount.toLocaleString('en-IN')}`} />
            ) : null}
            {remainingDue > 0 ? (
              <DetailRow label="Remaining Liability" value={`₹${remainingDue.toLocaleString('en-IN')}`} />
            ) : null}
            <DetailRow label="Payment Method" value={methodMeta.label} />
            {refStr !== '—' ? (
              <DetailRow label={methodMeta.refLabel} value={refStr} copyable />
            ) : null}
            {invoice.payerNotes ? (
              <DetailRow label="Payer Remarks" value={invoice.payerNotes} />
            ) : null}
            {invoice.paymentScreenshot ? (
              <DetailRow
                label="Attached Proof"
                value={isImageProof(invoice.paymentScreenshot) ? 'Payment Screenshot' : 'Proof Document'}
              />
            ) : null}
            <DetailRow label="Status" value={status.replace(/_/g, ' ')} />
          </DetailSection>

          {/* Action CTAs */}
          <View className="gap-3 pt-2">
            {/* Direct Link to Child Invoice Details Screen */}
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              leftIcon={FileText}
              onPress={() => {
                onClose();
                router.navigate(`/(resident)/billing/invoice/${invoice._id || invoice.invoiceNumber}` as any);
              }}
              accessibilityRole="button"
              accessibilityLabel="View Full Invoice Statement and Itemized Breakdown"
            >
              View Full Invoice Statement
            </Button>

            {isPendingVerification && onApproveOffline ? (
              <View className="gap-2">
                <Button
                  variant="default"
                  size="lg"
                  className="w-full"
                  disabled={isApproving || isRejecting || amountToApprove <= 0}
                  loading={isApproving}
                  onPress={() => setShowConfirmModal(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Approve and Clear Offline Payment"
                >
                  {willBeFullyPaid
                    ? `Mark as Paid • Full ₹${amountToApprove.toLocaleString('en-IN')}`
                    : `Approve Custom Amount • ₹${amountToApprove.toLocaleString('en-IN')}`}
                </Button>

                {onRejectOffline ? (
                  <Button
                    variant="destructive-outline"
                    size="default"
                    className="w-full"
                    disabled={isApproving || isRejecting}
                    loading={isRejecting}
                    onPress={() => setShowRejectModal(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Reject Payment Submission"
                  >
                    Reject Submission
                  </Button>
                ) : null}
              </View>
            ) : null}

            {isUnpaid && !isPendingVerification && onSettleOfflineModal ? (
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                onPress={() => {
                  onClose();
                  onSettleOfflineModal(invoice);
                }}
                accessibilityRole="button"
                accessibilityLabel="Record Offline Settlement"
              >
                Record Offline Settlement
              </Button>
            ) : null}

            {status !== 'PAID' ? (
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                leftIcon={Bell}
                disabled={isApproving || isRejecting || isSendingReminder}
                loading={isSendingReminder}
                onPress={handleSendInAppReminder}
                accessibilityRole="button"
                accessibilityLabel="Send in-app reminder to resident"
              >
                Send In-App Reminder
              </Button>
            ) : null}

            <Button
              variant="ghost"
              size="lg"
              className="w-full"
              onPress={handleShareReceipt}
              accessibilityRole="button"
              accessibilityLabel="Share or Print Statement"
            >
              Share / Print Statement
            </Button>
          </View>
        </View>
      </BottomSheet>

      {/* Confirmation Modal for Clearance */}
      <ConfirmationModal
        visible={showConfirmModal}
        title={willBeFullyPaid ? 'Mark Invoice as Paid?' : 'Approve Custom Amount?'}
        message={`Confirm approval of ₹${amountToApprove.toLocaleString('en-IN')} via ${methodMeta.label} (${methodMeta.refLabel}: #${refStr}) for Invoice #${invNo}. Status will update to ${willBeFullyPaid ? 'PAID' : 'PARTIALLY_PAID (Remaining: ₹' + remainingAfterApproval.toLocaleString('en-IN') + ')'}.`}
        confirmLabel={willBeFullyPaid ? 'Mark as Paid' : 'Approve Partial'}
        cancelLabel="Cancel"
        variant="info"
        loading={isApproving}
        onConfirm={handleConfirmApprove}
        onCancel={() => setShowConfirmModal(false)}
      />

      {/* Confirmation Modal for Payment Rejection */}
      <ConfirmationModal
        visible={showRejectModal}
        title="Reject Payment Submission?"
        message={`Are you sure you want to reject the payment submission (Ref #${refStr}) for Invoice #${invNo}? The invoice will revert to its previous unpaid balance status.`}
        confirmLabel="Reject Submission"
        cancelLabel="Cancel"
        variant="danger"
        loading={isRejecting}
        onConfirm={handleConfirmReject}
        onCancel={() => setShowRejectModal(false)}
      />

      {/* Fullscreen Proof Preview Modal */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={!!previewProofUrl} transparent animationType="fade" onRequestClose={() => setPreviewProofUrl(null)}>
        <View className="flex-1 bg-black/90 items-center justify-center p-4">
          <View
            className="absolute left-4 right-4 z-10 flex-row items-center justify-between"
            style={{ top: insets.top + 12 }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (previewProofUrl) Linking.openURL(previewProofUrl);
              }}
              className="min-h-touch flex-row items-center gap-2 rounded-full bg-white/20 px-4 active:opacity-80"
            >
              <Icon as={ExternalLink} size={16} className="text-white" />
              <Text className="text-xs font-semibold text-white">Open Original</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              onPress={() => setPreviewProofUrl(null)}
              className="h-touch w-touch items-center justify-center rounded-full bg-white/20 active:opacity-80"
            >
              <Icon as={X} size={22} className="text-white" />
            </Pressable>
          </View>

          {previewProofUrl ? (
            <RNImage
              accessible accessibilityLabel="Payment proof screenshot"
              source={{ uri: previewProofUrl }}
              className="w-full h-4/5"
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </>
  );
}

export default InvoiceActionsBottomSheet;

