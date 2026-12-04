import React, { useState, useEffect, useMemo } from 'react';
import { View, Pressable, Alert, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { AttachmentPicker, Attachment } from '@/components/ui/AttachmentPicker';
import {
  Banknote,
  Landmark,
  Smartphone,
  FileCheck,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Download,
  Printer,
  ChevronRight,
} from 'lucide-react-native';
import { Invoice } from '../types';
import { generateInvoiceHtml, exportInvoiceHtmlDocument } from '../utils/invoicePdfUtility';
import billingService from '../services/billingService';

export type AdminOfflinePaymentType = 'CASH' | 'BANK_TRANSFER' | 'UPI' | 'CHEQUE' | 'DEMAND_DRAFT';

interface AdminPaymentMethodOption {
  key: AdminOfflinePaymentType;
  label: string;
  sublabel: string;
  icon: any;
  prefix: string;
  placeholder: string;
  refLabel?: string;
}

export const ADMIN_OFFLINE_METHODS: AdminPaymentMethodOption[] = [
  {
    key: 'CASH',
    label: 'Cash',
    sublabel: 'Office Cash',
    icon: Banknote,
    prefix: 'CASH',
    placeholder: 'e.g. Receipt # or cash memo (Optional)',
    refLabel: '3. Reference / Receipt Number (Optional)',
  },
  {
    key: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    sublabel: 'NEFT / RTGS / IMPS',
    icon: Landmark,
    prefix: 'BANK',
    placeholder: 'e.g. UTR / IMPS / NEFT Reference Number',
    refLabel: '3. Bank UTR / Reference Number',
  },
  {
    key: 'UPI',
    label: 'UPI / QR',
    sublabel: 'GPay, PhonePe, Paytm',
    icon: Smartphone,
    prefix: 'UPI',
    placeholder: 'e.g. 12-digit UPI Reference / UTR',
    refLabel: '3. UPI Reference / UTR (12 Digits)',
  },
  {
    key: 'CHEQUE',
    label: 'Cheque',
    sublabel: 'Bank Cheque',
    icon: FileCheck,
    prefix: 'CHQ',
    placeholder: 'e.g. Cheque #004521, HDFC Bank',
    refLabel: '3. Cheque Number & Bank Name',
  },
  {
    key: 'DEMAND_DRAFT',
    label: 'Demand Draft',
    sublabel: 'Bank DD',
    icon: Building2,
    prefix: 'DD',
    placeholder: 'e.g. DD #771234, SBI Bank',
    refLabel: '3. Demand Draft Number & Bank',
  },
];

export interface AdminOfflineSettleSheetProps {
  visible: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onSuccess?: (updatedInvoice: any) => void;
  communityName?: string;
}

export function AdminOfflineSettleSheet({
  visible,
  onClose,
  invoice,
  onSuccess,
  communityName = 'Community Workspace',
}: AdminOfflineSettleSheetProps) {
  // Method: All 5 offline payment channels
  const [paymentMethod, setPaymentMethod] = useState<AdminOfflinePaymentType>('CASH');
  // Amount Mode: Full or Custom
  const [paymentMode, setPaymentMode] = useState<'FULL' | 'CUSTOM'>('FULL');
  const [customAmountStr, setCustomAmountStr] = useState<string>('');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  // Flow State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Post-payment success state
  const [settledResult, setSettledResult] = useState<any | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Financial figures
  const totalDue = invoice?.totalDue ?? invoice?.amount ?? 0;
  const paidAmount = invoice?.paidAmount ?? 0;
  const remainingDue =
    (invoice as any)?.outstandingAmount !== undefined
      ? (invoice as any).outstandingAmount
      : Math.max(0, totalDue - paidAmount);

  const amountToSettle = useMemo(() => {
    if (paymentMode === 'FULL') return remainingDue;
    const parsed = parseFloat(customAmountStr);
    return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  }, [paymentMode, customAmountStr, remainingDue]);

  const remainingAfterPayment = Math.max(0, Math.round((remainingDue - amountToSettle) * 100) / 100);
  const willBeFullyPaid = remainingAfterPayment === 0;

  const isReferenceRequired = paymentMethod !== 'CASH';
  const isReferenceMissing = isReferenceRequired && !referenceNumber.trim();
  const isAmountTooHigh = amountToSettle > remainingDue;
  const isFormInvalid = isAmountTooHigh || amountToSettle <= 0 || isReferenceMissing;

  // Reset form upon opening
  useEffect(() => {
    if (visible && invoice) {
      setPaymentMethod('CASH');
      setPaymentMode('FULL');
      setCustomAmountStr('');
      setReferenceNumber('');
      setNotes('');
      setAttachments([]);
      setError(null);
      setIsSubmitting(false);
      setShowConfirmModal(false);
      setSettledResult(null);
    }
  }, [visible, invoice, remainingDue]);

  const currentMethodOption = useMemo(() => {
    return ADMIN_OFFLINE_METHODS.find((m) => m.key === paymentMethod) || ADMIN_OFFLINE_METHODS[0];
  }, [paymentMethod]);

  // Clear reference when payment method changes so the method's placeholder shows
  const handleMethodChange = (method: AdminOfflinePaymentType) => {
    setPaymentMethod(method);
    setReferenceNumber('');
  };

  if (!invoice) return null;

  const invNo = invoice.invoiceNumber || invoice._id || '—';
  const unitStr = invoice.unitNumber ? `Villa ${invoice.unitNumber}` : 'Villa Unit';
  const residentStr = invoice.targetUser || (invoice as any)?.residentName || 'Resident';

  const handleRecordPayment = async () => {
    if (!invoice._id || isFormInvalid || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      // Upload proof attachment if attached
      let uploadedProofUrl: string | undefined;
      if (attachments.length > 0) {
        try {
          const formData = new FormData();
          const fileItem = attachments[0];
          if (Platform.OS === 'web' && fileItem.file) {
            formData.append('proof', fileItem.file);
          } else {
            formData.append('proof', {
              uri: fileItem.uri,
              name: fileItem.name || 'admin_proof.jpg',
              type: fileItem.type || 'image/jpeg',
            } as any);
          }
          const uploadRes = await billingService.uploadProof(formData);
          uploadedProofUrl = uploadRes?.url;
        } catch (uploadErr) {
          console.warn('[AdminOfflineSettleSheet] Proof upload fallback to local URI:', uploadErr);
          uploadedProofUrl = attachments[0].uri;
        }
      }

      const effectiveRef = referenceNumber.trim() || undefined;

      const payload = {
        amount: amountToSettle,
        settlementType: willBeFullyPaid ? ('FULL' as const) : ('CUSTOM' as const),
        paymentMethod,
        paymentReference: effectiveRef,
        reference: effectiveRef,
        notes: notes.trim() || undefined,
        paymentScreenshot: uploadedProofUrl,
      };

      const result = await billingService.approveInvoiceOffline(invoice._id, payload);

      setIsSubmitting(false);
      setShowConfirmModal(false);
      setSettledResult(result);
      if (onSuccess) onSuccess(result);
    } catch (err: any) {
      setIsSubmitting(false);
      setShowConfirmModal(false);
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to record offline payment';
      setError(errMsg);
      Alert.alert('Payment Recording Failed', errMsg);
    }
  };

  // PDF Actions
  const handlePdfAction = async (action: 'download' | 'print') => {
    try {
      setIsExportingPdf(true);
      const targetInvoice = settledResult || {
        ...invoice,
        paidAmount: (invoice.paidAmount || 0) + amountToSettle,
        outstandingAmount: remainingAfterPayment,
        status: willBeFullyPaid ? 'PAID' : 'PARTIALLY_PAID',
        paymentMethod,
        offlineReference: referenceNumber,
      };

      const html = generateInvoiceHtml(targetInvoice, {
        communityName,
        residentName: residentStr,
      });

      const filename = `Invoice_${invNo}_${paymentMethod}.html`;
      await exportInvoiceHtmlDocument(html, filename, `Invoice Statement #${invNo}`, { action });
      setIsExportingPdf(false);
    } catch (pdfErr: any) {
      setIsExportingPdf(false);
      Alert.alert('PDF Generation Failed', pdfErr?.message || 'Unable to render invoice PDF.');
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={settledResult ? `Receipt Generated • #${invNo}` : `Record Offline Payment • #${invNo}`}
      >
        <View className="py-2 pb-3">
          {error ? (
            <View className="mb-3">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </View>
          ) : null}

          {/* If already settled successfully, show PDF actions and summary */}
          {settledResult ? (
            <View className="gap-4">
              <View className="items-center justify-center rounded-2xl bg-muted p-5">
                <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-success-soft">
                  <Icon as={CheckCircle2} size={28} className="text-success" />
                </View>
                <Text className="text-center text-lg font-bold tracking-tight text-foreground">
                  Payment Recorded Successfully!
                </Text>
                <Text className="mt-1 text-center text-xs font-medium text-muted-foreground">
                  ₹{amountToSettle.toLocaleString('en-IN')} received via {currentMethodOption.label} for {unitStr}. Notification has been dispatched to {residentStr}.
                </Text>

                <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">
                  <StatusBadge
                    label={willBeFullyPaid ? 'FULLY PAID' : 'PARTIALLY PAID'}
                    variant={willBeFullyPaid ? 'success' : 'warning'}
                  />
                  {remainingAfterPayment > 0 ? (
                    <Text className="text-xs font-semibold text-warning">
                      Remaining: ₹{remainingAfterPayment.toLocaleString('en-IN')}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* PDF Actions CTA */}
              <View className="gap-3">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  Invoice & Statement Documents
                </Text>

                <View className="flex-row gap-2.5">
                  <Button
                    variant="outline"
                    size="default"
                    className="flex-1"
                    leftIcon={Printer}
                    onPress={() => handlePdfAction('print')}
                    disabled={isExportingPdf}
                    accessibilityRole="button"
                    accessibilityLabel="View PDF Invoice"
                  >
                    View PDF
                  </Button>

                  <Button
                    variant="default"
                    size="default"
                    className="flex-1"
                    leftIcon={Download}
                    onPress={() => handlePdfAction('download')}
                    disabled={isExportingPdf}
                    accessibilityRole="button"
                    accessibilityLabel="Download PDF Invoice"
                  >
                    Download PDF
                  </Button>
                </View>
              </View>

              <Button
                variant="secondary"
                size="lg"
                className="w-full mt-2"
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close Settlement Sheet"
              >
                <Text className="text-sm font-bold text-secondary-foreground">Done</Text>
              </Button>
            </View>
          ) : (
            // Offline Payment Form (All 5 Offline Channels, Full & Custom Amount)
            <View className="gap-4">
              {/* Unit & Due Summary Header */}
              <View className="flex-row items-end justify-between gap-3 rounded-2xl bg-muted p-4">
                <View className="min-w-0 flex-1">
                  <Text className="text-xs font-medium text-muted-foreground">Target Unit & Resident</Text>
                  <Text className="mt-0.5 text-sm font-semibold text-foreground" numberOfLines={2}>
                    {unitStr} ({residentStr})
                  </Text>
                </View>
                <View className="shrink-0 items-end">
                  <Text className="text-xs font-medium text-muted-foreground">Current Outstanding</Text>
                  <Text className="mt-0.5 text-lg font-bold tracking-tight text-danger">
                    ₹{remainingDue.toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              {/* 1. Payment Method: All 5 Channels */}
              <View className="gap-2">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  1. Select Payment Method
                </Text>

                <View className="flex-row flex-wrap gap-2">
                  {ADMIN_OFFLINE_METHODS.map((method) => {
                    const isSelected = paymentMethod === method.key;
                    const MethodIcon = method.icon;
                    return (
                      <Pressable
                        key={method.key}
                        onPress={() => handleMethodChange(method.key)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        className={`min-h-touch flex-row items-center gap-2 rounded-xl border p-2.5 active:opacity-80 ${
                          isSelected ? 'border-foreground bg-muted' : 'border-border bg-card'
                        } ${method.key === 'DEMAND_DRAFT' ? 'w-full' : 'min-w-[45%] flex-1'}`}
                      >
                        <View
                          className={`h-9 w-9 items-center justify-center rounded-lg ${
                            isSelected ? 'bg-primary/10' : 'bg-muted'
                          }`}
                        >
                          <Icon
                            as={MethodIcon}
                            size={16}
                            className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                          />
                        </View>
                        <View className="min-w-0 flex-1">
                          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                            {method.label}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                            {method.sublabel}
                          </Text>
                        </View>
                        {isSelected ? (
                          <View className="h-5 w-5 items-center justify-center rounded-full bg-foreground">
                            <Icon as={Check} size={12} className="text-primary-foreground" />
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 2. Amount Mode: Full vs Custom */}
              <View className="gap-2.5">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  2. Settle Amount Mode
                </Text>

                {/* Option A: Full Amount */}
                <Pressable
                  onPress={() => setPaymentMode('FULL')}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: paymentMode === 'FULL' }}
                  className={`min-h-touch flex-row items-center justify-between gap-2 rounded-xl border p-3.5 active:opacity-80 ${
                    paymentMode === 'FULL'
                      ? 'border-foreground bg-muted'
                      : 'border-border bg-card'
                  }`}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        paymentMode === 'FULL'
                          ? 'border-primary bg-primary'
                          : 'border-input'
                      }`}
                    >
                      {paymentMode === 'FULL' ? (
                        <Icon as={Check} size={12} className="text-primary-foreground" />
                      ) : null}
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-semibold text-foreground">Full Amount</Text>
                      <Text className="text-xs font-medium text-muted-foreground">
                        Clear total remaining balance
                      </Text>
                    </View>
                  </View>
                  <Text className="shrink-0 text-base font-semibold text-foreground">
                    ₹{remainingDue.toLocaleString('en-IN')}
                  </Text>
                </Pressable>

                {/* Option B: Custom Amount */}
                <Pressable
                  onPress={() => setPaymentMode('CUSTOM')}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: paymentMode === 'CUSTOM' }}
                  className={`min-h-touch justify-center rounded-xl border p-3.5 active:opacity-80 ${
                    paymentMode === 'CUSTOM'
                      ? 'border-foreground bg-muted'
                      : 'border-border bg-card'
                  }`}
                >
                  <View className="flex-row items-center gap-3">
                    <View
                      className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        paymentMode === 'CUSTOM'
                          ? 'border-primary bg-primary'
                          : 'border-input'
                      }`}
                    >
                      {paymentMode === 'CUSTOM' ? (
                        <Icon as={Check} size={12} className="text-primary-foreground" />
                      ) : null}
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-semibold text-foreground">Custom Amount</Text>
                      <Text className="text-xs font-medium text-muted-foreground">
                        Settle partial payment and maintain remaining dues
                      </Text>
                    </View>
                  </View>

                  {paymentMode === 'CUSTOM' ? (
                    <View className="mt-3 ps-8">
                      <TextInput
                        label="Enter Amount Being Paid (₹)"
                        required
                        value={customAmountStr}
                        onChangeText={setCustomAmountStr}
                        placeholder={`Max ₹${remainingDue.toLocaleString('en-IN')}`}
                        keyboardType="numeric"
                        inputClassName="font-bold text-base"
                        error={
                          isAmountTooHigh
                            ? `Cannot exceed current due of ₹${remainingDue.toLocaleString('en-IN')}`
                            : undefined
                        }
                      />
                    </View>
                  ) : null}
                </Pressable>

                {/* Dynamic Remaining Balance Calculation Box */}
                <View className="flex-row items-end justify-between gap-3 rounded-2xl bg-muted p-4">
                  <View className="min-w-0 flex-1">
                    <Text className="text-xs font-medium text-muted-foreground">Paid Amount Now</Text>
                    <Text
                      className="mt-0.5 text-2xl font-extrabold tracking-tight text-foreground"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                    >
                      ₹{amountToSettle.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View className="shrink-0 items-end">
                    <Text className="text-xs font-medium text-muted-foreground">Remaining Amount</Text>
                    <Text
                      className={`mt-0.5 text-sm font-semibold ${
                        remainingAfterPayment > 0 ? 'text-warning' : 'text-success'
                      }`}
                    >
                      ₹{remainingAfterPayment.toLocaleString('en-IN')} (
                      {willBeFullyPaid ? 'FULLY PAID' : 'PARTIAL'})
                    </Text>
                  </View>
                </View>
              </View>

              {/* 3. Reference */}
              <View className="gap-1.5">
                <TextInput
                  label={currentMethodOption.refLabel || '3. Reference / Receipt Number'}
                  required={isReferenceRequired}
                  value={referenceNumber}
                  onChangeText={setReferenceNumber}
                  placeholder={currentMethodOption.placeholder}
                  leftIcon={FileText}
                />
                {isReferenceRequired && !referenceNumber.trim() ? (
                  <Text className="ms-1 text-2xs font-medium text-warning">
                    * Mandatory: Enter transaction UTR, cheque #, or reference ID to record
                  </Text>
                ) : null}
              </View>

              {/* 4. Receipt / Proof Attachment (Optional) */}
              <View className="gap-1.5">
                <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                  4. Receipt / Document Proof (Optional)
                </Text>
                <Text className="mb-1 text-xs font-medium text-muted-foreground">
                  Attach physical cheque photo, bank deposit slip, or payment screenshot
                </Text>
                <AttachmentPicker
                  attachments={attachments}
                  onAdd={(newFiles) => setAttachments((prev) => [...prev, ...newFiles])}
                  onRemove={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                  maxFiles={1}
                  accept="images-and-pdf"
                />
              </View>

              {/* 5. Internal Notes */}
              <View className="gap-2.5">
                <TextInput
                  label="5. Internal Notes / Received From (Optional)"
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Handed to facility manager / Cheque #1024"
                />
              </View>

              {/* Submit CTA */}
              <Button
                variant="default"
                size="lg"
                className="mt-1 w-full"
                rightIcon={ChevronRight}
                disabled={isFormInvalid || isSubmitting}
                loading={isSubmitting}
                onPress={() => {
                  if (isReferenceMissing) {
                    Alert.alert('Reference Required', `Please enter the transaction reference / UTR for ${currentMethodOption.label}.`);
                    return;
                  }
                  if (isFormInvalid) return;
                  setShowConfirmModal(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Record ${currentMethodOption.label} payment`}
              >
                {`Record ${currentMethodOption.label} • ₹${amountToSettle.toLocaleString('en-IN')}`}
              </Button>
            </View>
          )}
        </View>
      </BottomSheet>

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showConfirmModal}
        title={`Confirm ${currentMethodOption.label} Settlement?`}
        message={`Confirm receiving ₹${amountToSettle.toLocaleString('en-IN')} via ${currentMethodOption.label} for Invoice #${invNo}.${referenceNumber.trim() ? ` (Ref: ${referenceNumber.trim()})` : ''} Status will update to ${willBeFullyPaid ? 'PAID' : 'PARTIALLY PAID'} with Remaining Due of ₹${remainingAfterPayment.toLocaleString('en-IN')}. A user notification will be dispatched.`}
        confirmLabel="Confirm & Record"
        cancelLabel="Cancel"
        variant="info"
        loading={isSubmitting}
        onConfirm={handleRecordPayment}
        onCancel={() => setShowConfirmModal(false)}
      />
    </>
  );
}

export default AdminOfflineSettleSheet;
