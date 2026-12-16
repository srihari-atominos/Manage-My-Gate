import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, ScrollView, RefreshControl, Share, TouchableOpacity, Image as RNImage, Modal, Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/common/Button';
import { StatusBadge, getStatusVariant } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { ProgressBar } from '@/components/common/ProgressBar';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView } from '@/lib/theme';
import {
  Receipt,
  Calendar,
  Clock,
  ChevronRight,
  ShieldAlert,
  Download,
  Share2,
  FileText,
  QrCode,
  Banknote,
  Landmark,
  CreditCard,
  FileSpreadsheet,
  ExternalLink,
  Eye,
  X,
  AlertCircle,
} from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useBilling } from '../hooks/useBilling';
import { useBillingSocket } from '../hooks/useBillingSocket';
import { billingService } from '../services/billingService';
import paymentService from '../../payment/services/paymentService';
import { InvoiceStatus, Invoice } from '../types';
import { PaymentCheckoutSheet } from '../components/PaymentCheckoutSheet';
import { OfflineSettleSheet } from '../components/OfflineSettleSheet';
import { PaymentReceiptModal } from '../components/PaymentReceiptModal';
import { InvoiceQRModal } from '../components/InvoiceQRModal';
import { generateInvoiceHtml, exportInvoiceHtmlDocument } from '../utils/invoicePdfUtility';
import { getImageUrl } from '@/src/utils/imageUrl';
import { useTranslation } from '@/src/utils/i18n';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const getMethodMeta = (method?: string) => {
  const m = (method || 'BANK_TRANSFER').toUpperCase();
  switch (m) {
    case 'CHEQUE':
      return {
        label: 'Cheque Payment',
        icon: FileSpreadsheet,
        badgeBg: 'bg-info-soft border-info/20',
        textColor: 'text-foreground',
        subTextColor: 'text-muted-foreground',
        iconColor: 'text-info',
        refLabel: 'Cheque #',
      };
    case 'UPI':
      return {
        label: 'UPI / QR Payment',
        icon: QrCode,
        badgeBg: 'bg-info-soft border-info/20',
        textColor: 'text-foreground',
        subTextColor: 'text-muted-foreground',
        iconColor: 'text-info',
        refLabel: 'UPI / UTR Ref',
      };
    case 'DEMAND_DRAFT':
      return {
        label: 'Demand Draft (DD)',
        icon: CreditCard,
        badgeBg: 'bg-info-soft border-info/20',
        textColor: 'text-foreground',
        subTextColor: 'text-muted-foreground',
        iconColor: 'text-info',
        refLabel: 'DD Number',
      };
    case 'CASH':
      return {
        label: 'Cash Payment',
        icon: Banknote,
        badgeBg: 'bg-success-soft border-success/20',
        textColor: 'text-foreground',
        subTextColor: 'text-muted-foreground',
        iconColor: 'text-success',
        refLabel: 'Cash Receipt Ref',
      };
    case 'BANK_TRANSFER':
    case 'NEFT':
    default:
      return {
        label: 'Bank Transfer (NEFT/IMPS)',
        icon: Landmark,
        badgeBg: 'bg-warning-soft border-warning/20',
        textColor: 'text-foreground',
        subTextColor: 'text-muted-foreground',
        iconColor: 'text-warning',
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

export function InvoiceDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string }>();
  const invoiceId = params?.id || '';

  const [showCheckout, setShowCheckout] = useState(false);
  const [showOfflineSheet, setShowOfflineSheet] = useState(false);
  const [offlineAmount, setOfflineAmount] = useState<number | undefined>(undefined);
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [fallbackInvoice, setFallbackInvoice] = useState<Invoice | null>(null);
  const [fallbackLoading, setFallbackLoading] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<any | null>(null);
  const [receiptAmount, setReceiptAmount] = useState<number | undefined>(undefined);
  const [receiptMethod, setReceiptMethod] = useState<string | undefined>(undefined);

  const {
    activeDues,
    invoicesList,
    loadingStates,
    error,
    loadResidentDues,
    resetBillingError,
  } = useBilling();

  // Socket listener for real-time invoice status updates
  useBillingSocket();

  useEffect(() => {
    loadResidentDues();
  }, [loadResidentDues]);

  // Find invoice from Redux state
  const reduxInvoice: Invoice | null = useMemo(() => {
    if (!invoiceId) return null;

    // 1. Search in invoicesList
    const inGrid = invoicesList.find(
      (inv) =>
        String(inv._id || (inv as any).id || '') === String(invoiceId) ||
        String(inv.invoiceNumber || '') === String(invoiceId)
    );
    if (inGrid) return inGrid;

    // 2. Search in activeDues.recentInvoices
    const recent = activeDues?.recentInvoices || [];
    const inRecent = recent.find(
      (inv) =>
        String(inv._id || (inv as any).id || '') === String(invoiceId) ||
        String(inv.invoiceNumber || '') === String(invoiceId)
    );
    if (inRecent) return inRecent;

    // 3. Search in activeDues.unitBreakdown
    const breakdown = activeDues?.unitBreakdown || [];
    const inBreakdown = breakdown.find(
      (inv) =>
        String(inv.invoiceId || inv._id || (inv as any).id || '') === String(invoiceId) ||
        String(inv.invoiceNumber || '') === String(invoiceId)
    );
    if (inBreakdown) {
      const totalDue = inBreakdown.totalDue || 0;
      const paidAmount = inBreakdown.paidAmount || 0;
      const outstandingAmount = inBreakdown.outstandingAmount ?? Math.max(0, totalDue - paidAmount);
      return {
        _id: inBreakdown.invoiceId,
        invoiceNumber: inBreakdown.invoiceNumber,
        unitNumber: inBreakdown.unitNumber,
        totalDue,
        paidAmount,
        outstandingAmount,
        amount: totalDue,
        billingPeriodString: inBreakdown.billingPeriodString,
        status: inBreakdown.status,
        dueDate: inBreakdown.dueDate,
      };
    }

    return null;
  }, [invoiceId, invoicesList, activeDues]);

  // Always fetch fresh single invoice from backend on mount or invoiceId change
  useEffect(() => {
    if (!invoiceId) return;
    let isMounted = true;

    const fetchAuthoritativeInvoice = async () => {
      try {
        setFallbackLoading(true);
        const data = await billingService.getInvoiceById(invoiceId);
        if (data && isMounted) {
          setFallbackInvoice(data);
        }

        // Active session recovery check
        const activeSession = await paymentService.getActivePaymentSession('Invoice', invoiceId);
        if (activeSession && data) {
          if (data.status === 'PAID' || data.status === 'PARTIALLY_PAID') {
            await paymentService.clearActivePaymentSession('Invoice', invoiceId);
          }
        }
      } catch (err) {
        console.log('Direct invoice fetch completed or unavailable', err);
      } finally {
        if (isMounted) {
          setFallbackLoading(false);
        }
      }
    };

    fetchAuthoritativeInvoice();
    return () => {
      isMounted = false;
    };
  }, [invoiceId]);

  // Server invoice takes strict precedence over Redux dues summary
  const invoice = fallbackInvoice || reduxInvoice;
  const { user } = useAuth();

  const dynamicCommunityName = useMemo(() => {
    return (
      (invoice as any)?.communityName ||
      (invoice as any)?.orgName ||
      (invoice as any)?.organizationName ||
      (invoice as any)?.organization?.name ||
      (user as any)?.organizationName ||
      (user as any)?.activeOrganizationName ||
      (user as any)?.orgName ||
      (user as any)?.communityName ||
      (user as any)?.communityOrg ||
      (user as any)?.organization?.name ||
      'Community Workspace'
    );
  }, [invoice, user]);

  const handleRefresh = useCallback(() => {
    loadResidentDues();
    if (invoiceId) {
      billingService.getInvoiceById(invoiceId).then(setFallbackInvoice).catch(() => {});
    }
  }, [loadResidentDues, invoiceId]);

  // Export / Download PDF HTML statement
  const handleExportPdf = async (action: 'download' | 'print' = 'download') => {
    if (!invoice) return;
    try {
      setIsExporting(true);
      const invNum = invoice.invoiceNumber || invoice._id || 'INVOICE';
      const html = generateInvoiceHtml(invoice, {
        communityName: dynamicCommunityName,
        residentName: invoice.targetUser || (user as any)?.name || (user as any)?.fullName || 'Resident Owner',
      });

      await exportInvoiceHtmlDocument(
        html,
        `Invoice_${invNum}.html`,
        `Invoice Statement #${invNum}`,
        { action }
      );
    } catch (err) {
      console.error('Failed to export invoice document', err);
    } finally {
      setIsExporting(false);
    }
  };

  const isLoading = (loadingStates.fetchDues && !invoice) || (fallbackLoading && !invoice);

  if (!invoice && !isLoading) {
    return (
      <ScreenShell title="Invoice Details" iconName="Receipt">
        <View className="flex-1 items-center justify-center p-6 bg-background">
          <EmptyState
            icon={ShieldAlert}
            title="Invoice Not Found"
            description="The requested maintenance invoice could not be located or has been archived."
            actionLabel="Back to My Dues"
            onAction={() => router.back()}
          />
        </View>
      </ScreenShell>
    );
  }

  const invNo = invoice?.invoiceNumber || invoice?._id || '—';
  const unitStr = invoice?.unitNumber ? `Villa ${invoice.unitNumber}` : 'Villa Unit';
  const periodStr = invoice?.billingPeriodString || 'Current Billing Cycle';
  const residentStr = invoice?.targetUser || 'Resident Owner';
  const dueDateStr = invoice?.dueDate ? new Date(invoice.dueDate).toLocaleDateString('en-IN') : '—';
  const invoiceDateStr = invoice?.createdAt
    ? new Date(invoice.createdAt).toLocaleDateString('en-IN')
    : '—';

  // Itemized Charge breakdown figures
  const snapshot = (invoice as any)?.financialSnapshot || (invoice as any)?.snapshot || {};
  const currentCharge = snapshot.currentCharge ?? (invoice as any)?.currentCharge ?? invoice?.amount ?? invoice?.totalDue ?? 0;
  const previousOutstanding = snapshot.previousOutstanding ?? (invoice as any)?.previousOutstanding ?? 0;
  const lateFee = snapshot.lateFee ?? (invoice as any)?.lateFeeAmount ?? 0;
  const taxAmount = snapshot.taxAmount ?? (invoice as any)?.taxAmount ?? 0;

  const totalDue = invoice?.totalDue ?? (currentCharge + previousOutstanding + lateFee + taxAmount);
  const paidAmount = invoice?.paidAmount ?? 0;
  const remainingDue = Math.max(0, totalDue - paidAmount);

  // Status variants
  const status: InvoiceStatus = invoice?.status || 'UNPAID';
  const statusVariant = getStatusVariant(status);
  const statusLabel = status.replace(/_/g, ' ');

  const isPaid = status === 'PAID';
  const isPendingVerification = status === 'VERIFICATION_PENDING';
  const isCancelled = status === 'CANCELLED';
  const isPartial = status === 'PARTIALLY_PAID' || (paidAmount > 0 && remainingDue > 0);
  const methodMeta = getMethodMeta(invoice?.paymentMethod);

  // Payment progress percentage
  const paidPercentage =
    totalDue > 0
      ? Math.min(100, Math.round((paidAmount / totalDue) * 100))
      : isPaid
      ? 100
      : 0;

  return (
    <ScreenShell
      title={`Invoice #${invNo}`}
      subtitle={`${unitStr} • ${periodStr}`}
      iconName="Receipt"
      hideBottomNav={true}
      headerRight={
        invoice ? (
          <View className="flex-row items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={QrCode}
              onPress={() => setShowQR(true)}
              className="px-3 shrink-0"
              textClassName="text-xs font-semibold text-foreground"
              accessibilityRole="button"
              accessibilityLabel="Show Invoice QR Pass"
            >
              QR Pass
            </Button>
          </View>
        ) : null
      }
    >
      <View className="flex-1 bg-background">
        {/* Error Banner Container */}
        {error ? (
          <View className="mb-2 px-4">
            <ErrorBanner message={error} onDismiss={() => resetBillingError()} />
          </View>
        ) : null}

        {isLoading ? (
          <View className="p-4">
            <SkeletonLoader count={3} />
          </View>
        ) : (
          <ScrollView {...screenScrollProps}
            className="flex-1 pt-2"
            contentContainerStyle={{
              paddingBottom: !isPaid && !isCancelled && !isPendingVerification && remainingDue > 0 ? 96 + Math.max(insets.bottom, 16) : 40,
            }}
            refreshControl={
              <RefreshControl
                refreshing={loadingStates.fetchDues || fallbackLoading}
                onRefresh={handleRefresh}
              />
            }
          >
            <ResponsiveContainer size="reading" className="gap-4">
            {/* Invoice hero: amount on the navy brand surface */}
            <EnterView index={0} className="bg-navy rounded-3xl p-5 shadow-md">
              <View className="flex-row items-center justify-between mb-4 gap-2">
                <View className="flex-row items-center flex-1 min-w-0">
                  <View className="w-11 h-11 rounded-full bg-navy-foreground/10 items-center justify-center me-3 shrink-0">
                    <Icon as={Receipt} size={20} className="text-navy-foreground" />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="text-navy-foreground font-semibold text-base" numberOfLines={1}>
                      {snapshot.assessmentName || (invoice as any)?.assessmentName || 'Maintenance Assessment'}
                    </Text>
                    <Text className="text-navy-foreground/70 text-xs font-medium" numberOfLines={1}>{unitStr} • {periodStr}</Text>
                  </View>
                </View>

                <StatusBadge label={statusLabel} variant={statusVariant} dot className="shrink-0" />
              </View>

              <Text className="text-micro font-bold text-navy-foreground/70 uppercase tracking-widest mb-1">
                {isPaid ? 'Total Settled Amount' : 'Remaining Outstanding Liability'}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                className="text-3xl font-extrabold text-navy-foreground tracking-tight"
              >
                ₹{(isPaid ? totalDue : remainingDue).toLocaleString('en-IN')}
              </Text>

              <View className="flex-row items-center justify-between flex-wrap gap-2 mt-4 pt-3 border-t border-navy-foreground/15">
                <View className="flex-row items-center min-w-0">
                  <Icon as={Calendar} size={14} className="text-navy-foreground/70 me-2 shrink-0" />
                  <Text className="text-xs text-navy-foreground/80 font-medium">Due: {dueDateStr}</Text>
                </View>
                <View className="flex-row items-center min-w-0">
                  <Icon as={Clock} size={14} className="text-navy-foreground/70 me-2 shrink-0" />
                  <Text className="text-xs text-navy-foreground/80 font-medium">Billed: {invoiceDateStr}</Text>
                </View>
              </View>

              {/* Payment Settlement Progress Bar */}
              {isPartial || paidAmount > 0 ? (
                <View className="mt-4">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-xs font-medium text-navy-foreground/70">Settlement Progress</Text>
                    <Text className="text-xs font-bold text-navy-foreground">{paidPercentage}%</Text>
                  </View>
                  <View className="h-2 w-full bg-navy-foreground/15 rounded-full overflow-hidden">
                    <View
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${paidPercentage}%` }}
                    />
                  </View>
                </View>
              ) : null}
            </EnterView>

            {/* Action Buttons: Share & Download PDF */}
            <View className="flex-row items-center gap-3">
              <Button
                variant="outline"
                size="default"
                leftIcon={Share2}
                onPress={() => handleExportPdf('print')}
                className="flex-1 px-2 min-w-0"
                accessibilityLabel="Share Statement"
              >
                Share
              </Button>
              <Button
                variant="secondary"
                size="default"
                leftIcon={isExporting ? FileText : Download}
                onPress={() => handleExportPdf('download')}
                disabled={isExporting}
                loading={isExporting}
                className="flex-1 px-2 min-w-0"
                accessibilityLabel="Download PDF Invoice"
              >
                Download PDF
              </Button>
            </View>

            {/* Verification Pending Info Banner */}
            {isPendingVerification ? (
              <View className={`border rounded-xl p-3 flex-row items-start ${methodMeta.badgeBg}`}>
                <Icon as={methodMeta.icon} size={20} className={`me-3 mt-0.5 ${methodMeta.iconColor}`} />
                <View className="flex-1">
                  <Text className={`text-sm font-semibold ${methodMeta.textColor}`}>
                    {`${methodMeta.label} Verification Pending`}
                  </Text>
                  <Text className={`text-xs font-medium mt-1 ${methodMeta.subTextColor}`}>
                    Your offline payment reference (#{invoice?.offlineReference || '—'}) has been submitted. The admin team is currently verifying the receipt and clearing the dues.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Rejection Info Banner */}
            {((invoice as any)?.rejectionReason || (invoice as any)?.auditHistory?.some((a: any) => a.action === 'OFFLINE_PAYMENT_REJECTED')) && !isPendingVerification ? (
              <View className=" bg-danger-soft rounded-2xl p-3 flex-row items-start">
                <Icon as={AlertCircle} size={20} className="me-3 mt-0.5 text-danger" />
                <View className="flex-1">
                  <Text accessibilityRole="alert" className="text-sm font-semibold text-danger">
                    Previous Payment Submission Rejected
                  </Text>
                  <Text className="text-xs font-medium mt-1 text-foreground">
                    Reason: {(invoice as any)?.rejectionReason || (invoice as any)?.auditHistory?.find((a: any) => a.action === 'OFFLINE_PAYMENT_REJECTED')?.reason || 'Payment details could not be verified by the admin.'}
                  </Text>
                  <Text className="text-2xs font-medium mt-1 text-muted-foreground">
                    Please submit a fresh payment request with valid transaction proof or pay using Digital Wallet / Online.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Offline Submission Details (Proof & Remarks) */}
            {(invoice?.payerNotes || invoice?.paymentScreenshot || (isPendingVerification && invoice?.offlineReference)) ? (
              <DetailSection title="Offline Payment Submission Details">
                {invoice?.paymentMethod ? (
                  <DetailRow label="Payment Method" value={methodMeta.label} />
                ) : null}
                {invoice?.offlineReference ? (
                  <DetailRow label={methodMeta.refLabel} value={invoice.offlineReference} copyable />
                ) : null}
                {(invoice as any)?.offlineAmount ? (
                  <DetailRow label="Submitted Amount" value={`₹${Number((invoice as any).offlineAmount).toLocaleString('en-IN')}`} />
                ) : null}
                {invoice?.payerNotes ? (
                  <DetailRow label="Payer Remarks / Description" value={invoice.payerNotes} />
                ) : null}
                {invoice?.paymentScreenshot ? (
                  <View className="py-2">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text className="text-xs font-semibold text-muted-foreground">Proof of Payment</Text>
                      <TouchableOpacity
                        onPress={() => {
                          const fullUrl = getImageUrl(invoice.paymentScreenshot);
                          if (isImageProof(invoice.paymentScreenshot)) {
                            setPreviewProofUrl(fullUrl);
                          } else {
                            Linking.openURL(fullUrl);
                          }
                        }}
                        className="flex-row items-center gap-1 bg-primary/10 px-3 py-2 rounded-md"
                        accessibilityRole="button"
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Icon as={isImageProof(invoice.paymentScreenshot) ? Eye : ExternalLink} size={14} className="text-primary-ink" />
                        <Text className="text-xs font-semibold text-primary-ink">
                          {isImageProof(invoice.paymentScreenshot) ? 'Preview Proof' : 'Open Document'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {isImageProof(invoice.paymentScreenshot) ? (
                      <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={() => setPreviewProofUrl(getImageUrl(invoice.paymentScreenshot))}
                        className="rounded-xl overflow-hidden bg-muted items-center justify-center h-44"
                        accessibilityRole="imagebutton"
                        accessibilityLabel="Tap to Zoom"
                      >
                        <RNImage
                          accessible accessibilityLabel="Payment proof screenshot"
                          source={{ uri: getImageUrl(invoice.paymentScreenshot) }}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                        <View className="absolute bottom-2 right-2 bg-black/70 px-3 py-1 rounded-md flex-row items-center gap-1">
                          <Icon as={Eye} size={12} color="#ffffff" />
                          <Text className="text-white text-2xs font-semibold">Tap to Zoom</Text>
                        </View>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(getImageUrl(invoice.paymentScreenshot))}
                        className="flex-row items-center gap-3 p-3 bg-muted rounded-xl"
                        accessibilityRole="button"
                      >
                        <View className="w-11 h-11 rounded-full bg-primary/10 items-center justify-center">
                          <Icon as={FileText} size={20} className="text-primary" />
                        </View>
                        <View className="flex-1 min-w-0">
                          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                            {invoice.paymentScreenshot.split('/').pop() || 'Proof_Document.pdf'}
                          </Text>
                          <Text className="text-2xs font-medium text-muted-foreground">Attached Document • Tap to Open</Text>
                        </View>
                        <Icon as={ExternalLink} size={16} className="text-muted-foreground" />
                      </TouchableOpacity>
                    )}
                  </View>
                ) : null}
              </DetailSection>
            ) : null}

            {/* Itemized Financial Charge Breakdown Section */}
            <DetailSection title="Itemized Financial Breakdown">
              <DetailRow
                label="Base Maintenance Charge"
                value={`₹${currentCharge.toLocaleString('en-IN')}`}
              />
              {previousOutstanding > 0 ? (
                <DetailRow
                  label="Previous Arrears Carried Forward"
                  value={`₹${previousOutstanding.toLocaleString('en-IN')}`}
                />
              ) : null}
              {lateFee > 0 ? (
                <DetailRow
                  label="Late Fee / Arrears Penalty"
                  value={`₹${lateFee.toLocaleString('en-IN')}`}
                />
              ) : null}
              {taxAmount > 0 ? (
                <DetailRow
                  label="Applicable GST / Taxes"
                  value={`₹${taxAmount.toLocaleString('en-IN')}`}
                />
              ) : null}
              <DetailRow
                label="Gross Total Billed"
                value={`₹${totalDue.toLocaleString('en-IN')}`}
              />
              {paidAmount > 0 ? (
                <DetailRow
                  label="Less Total Settled Amount"
                  value={`- ₹${paidAmount.toLocaleString('en-IN')}`}
                />
              ) : null}
              <DetailRow
                label="Net Balance Payable"
                value={`₹${remainingDue.toLocaleString('en-IN')}`}
              />
            </DetailSection>

            {/* Invoice Metadata Section */}
            <DetailSection title="Statement & Account Information">
              <DetailRow label="Invoice Number" value={invNo} copyable />
              <DetailRow label="Resident Account" value={residentStr} />
              <DetailRow label="Unit / Villa" value={unitStr} />
              <DetailRow
                label={t('payment_status', 'Payment Status')}
                value={<StatusBadge label={statusLabel} variant={statusVariant} size="sm" />}
              />
              {invoice?.createdAt || invoice?.date ? (
                <DetailRow
                  label="Created Date"
                  value={new Date(invoice.createdAt || invoice.date!).toLocaleDateString([], {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                />
              ) : null}
              {invoice?.paymentMethod ? (
                <DetailRow label="Payment Method" value={methodMeta.label} />
              ) : null}
              {invoice?.offlineReference ? (
                <DetailRow
                  label={methodMeta.refLabel}
                  value={invoice.offlineReference}
                  copyable
                />
              ) : null}
            </DetailSection>
            </ResponsiveContainer>
          </ScrollView>
        )}

        {/* Sticky Bottom Payment Action Bar */}
        {!isPaid && !isCancelled && !isPendingVerification && remainingDue > 0 && !['Community Admin', 'Super Admin', 'Platform Super Admin', 'Finance Admin'].includes((user as any)?.role) ? (
          <View
            className="absolute bottom-0 left-0 right-0 bg-card border-t border-border px-4 pt-3 shadow-md"
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          >
            <Button
              variant="default"
              size="lg"
              className="w-full max-w-[520px] native:tablet:max-w-full self-center"
              rightIcon={ChevronRight}
              onPress={() => setShowCheckout(true)}
              accessibilityRole="button"
              accessibilityLabel={`Proceed to Pay Remaining Dues ₹${remainingDue.toLocaleString('en-IN')}`}
            >
              {`Pay Remaining Dues • ₹${remainingDue.toLocaleString('en-IN')}`}
            </Button>
          </View>
        ) : null}

        {/* Payment Checkout Modal Sheet */}
        <PaymentCheckoutSheet
          visible={showCheckout}
          onClose={() => setShowCheckout(false)}
          invoice={invoice}
          onOpenOfflineSheet={(inv, amount) => {
            setShowCheckout(false);
            setOfflineAmount(amount);
            setShowOfflineSheet(true);
          }}
          onPaymentSuccess={(result: any, amountPaid?: number, paymentMethod?: string) => {
            loadResidentDues();
            const serverInv = result?.invoice || result?.data?.invoice || result?.data || result;
            if (serverInv && serverInv.status) {
              setFallbackInvoice(serverInv);
            } else if (invoiceId) {
              billingService.getInvoiceById(invoiceId).then(setFallbackInvoice).catch(() => {});
            }

            const authoritativeStatus = serverInv?.status || result?.status || 'PAID';
            const paid = serverInv?.paidAmount ?? (amountPaid !== undefined && amountPaid !== null ? Number(amountPaid) : invoice?.paidAmount || 0);
            const remaining = serverInv?.outstandingAmount ?? 0;
            const total = serverInv?.totalDue ?? invoice?.totalDue ?? (paid + remaining);

            const receiptData = {
              ...(invoice || {}),
              ...serverInv,
              ...(result || {}),
              invoiceNumber: serverInv?.invoiceNumber || invoice?.invoiceNumber || result?.invoiceNumber || invoice?._id,
              unitNumber: serverInv?.unitNumber || invoice?.unitNumber || (user as any)?.villaNumber || (user as any)?.activeVillaNumber || (user as any)?.unitNumber,
              assessmentName: serverInv?.assessmentName || invoice?.assessmentName || (invoice as any)?.snapshot?.assessmentName,
              totalDue: total,
              totalAmount: total,
              paidAmount: paid,
              amountPaid: amountPaid || paid,
              outstandingAmount: remaining,
              status: authoritativeStatus as any,
              paymentMethod: paymentMethod || result?.paymentMethod || 'Online Payment',
            };
            setReceiptInvoice(receiptData);
            setReceiptAmount(amountPaid || paid);
            setReceiptMethod(paymentMethod || 'Online Payment');
          }}
        />

        {/* Offline Settlement Modal Sheet */}
        <OfflineSettleSheet
          visible={showOfflineSheet}
          invoice={invoice}
          initialAmount={offlineAmount || remainingDue}
          onClose={() => setShowOfflineSheet(false)}
          onSettlementSubmitted={() => {
            loadResidentDues();
            if (invoiceId) {
              billingService.getInvoiceById(invoiceId).then(setFallbackInvoice).catch(() => {});
            }
          }}
        />

        {/* Post-Payment Invoice Receipt & PDF Modal */}
        <PaymentReceiptModal
          visible={!!receiptInvoice}
          invoice={receiptInvoice}
          amountPaid={receiptAmount}
          paymentMethod={receiptMethod}
          onClose={() => setReceiptInvoice(null)}
        />

        {/* Invoice QR Pass Modal */}
        <InvoiceQRModal
          visible={showQR}
          invoice={invoice}
          onClose={() => setShowQR(false)}
        />

        {/* Fullscreen Proof Preview Modal */}
        <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={!!previewProofUrl} transparent animationType="fade" onRequestClose={() => setPreviewProofUrl(null)}>
          <View className="flex-1 bg-black/90 items-center justify-center p-4">
            <View className="absolute left-6 right-6 flex-row justify-between items-center z-10" style={{ top: Math.max(insets.top, 16) + 8 }}>
              <TouchableOpacity
                onPress={() => {
                  if (previewProofUrl) Linking.openURL(previewProofUrl);
                }}
                className="min-h-touch flex-row items-center gap-1 bg-white/20 px-3 py-2 rounded-full"
                accessibilityRole="button"
              >
                <Icon as={ExternalLink} size={16} color="#ffffff" />
                <Text className="text-white text-xs font-semibold">Open Original</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPreviewProofUrl(null)}
                className="h-touch w-touch items-center justify-center rounded-full bg-white/20"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Icon as={X} size={22} color="#ffffff" />
              </TouchableOpacity>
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
      </View>
    </ScreenShell>
  );
}

export default InvoiceDetailsScreen;
