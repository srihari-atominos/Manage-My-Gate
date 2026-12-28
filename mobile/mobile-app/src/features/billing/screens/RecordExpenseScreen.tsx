import { Icon } from '@/components/ui/icon';
import React, { useRef, useState } from 'react';
import { useFormErrorFocus } from '@/src/hooks/useFormErrorFocus';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { pickReceipt } from '@/src/utils/receiptPicker';
import { useRouter } from '@/src/utils/safeRouter';
import {
  Receipt,
  FileText,
  FileEdit,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
  Camera,
  Check,
  CreditCard,
  DollarSign,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react-native';
import { useBackInterceptor } from '@/components/navigation/useBackInterceptor';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { DatePicker } from '@/components/common/DatePicker';
import expenseService from '../services/expenseService';
import { createOperationId } from '@/src/utils/idempotency';
import ReceiptCameraCaptureModal, { ReceiptCaptureFile } from '../components/ReceiptCameraCaptureModal';
import { inferReceiptDetailsFromFilename } from '../utils/receiptOcrMapping';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const types = [
  { label: 'Purchase', value: 'PURCHASE' },
  { label: 'Repairs & maintenance', value: 'REPAIRS_MAINTENANCE' },
  { label: 'Bills & utilities', value: 'BILLS_UTILITIES' },
  { label: 'Services & labour', value: 'SERVICES_LABOUR' },
  { label: 'Other expense', value: 'OTHER' },
];

const methods = [
  { label: 'UPI', value: 'UPI' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Bank transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
  { label: 'Card', value: 'CARD' },
  { label: 'Other', value: 'OTHER' },
];

const categoryMap: Record<string, string> = {
  PURCHASE: 'Purchase',
  REPAIRS_MAINTENANCE: 'Repairs & Maintenance',
  BILLS_UTILITIES: 'Bills & Utilities',
  SERVICES_LABOUR: 'Services & Labour',
  OTHER: 'Other',
};

const funding = (m: string) =>
  m === 'CASH'
    ? 'PETTY_CASH'
    : ['UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE'].includes(m)
    ? 'COMMUNITY_BANK_ACCOUNT'
    : 'OTHER';

export default function RecordExpenseScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { setFieldRef, setInputRef, focusFirstError } = useFormErrorFocus({ scrollViewRef });
  const [currentSlide, setCurrentSlide] = useState<0 | 1>(0);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [ocr, setOcr] = useState<any>(null);
  const [ocrFeedback, setOcrFeedback] = useState<{ tone: 'info' | 'success' | 'warning' | 'error'; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; amount?: string; category?: string }>({});
  const [cameraVisible, setCameraVisible] = useState(false);
  const [replacingReceipt, setReplacingReceipt] = useState(false);
  const [reviewFields, setReviewFields] = useState<Record<string, boolean>>({});

  const [f, setF] = useState({
    name: '',
    vendor: '',
    invoiceNumber: '',
    transactionReference: '',
    type: 'PURCHASE',
    category: categoryMap.PURCHASE,
    method: 'UPI',
    settlement: 'UNPAID' as 'PAID' | 'UNPAID',
    date: new Date(),
    amount: '',
  });

  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));

  const handleTypeChange = (newType: string) => {
    setF((x) => ({
      ...x,
      type: newType,
      category:
        newType === 'OTHER'
          ? x.type === 'OTHER'
            ? x.category
            : ''
          : categoryMap[newType] || 'Other',
    }));
    if (fieldErrors.category) {
      setFieldErrors((prev) => ({ ...prev, category: undefined }));
    }
  };

  const pick = async () => {
    const a = await pickReceipt();
    if (a) {
      if (a.size && a.size > 10 * 1024 * 1024) {
        return Alert.alert('Receipt too large', 'Maximum allowed file size is 10 MB.');
      }
      const captured: ReceiptCaptureFile = { uri: a.uri, name: a.name, type: a.type, file: a.file };
      setReceipt(captured);
      setOcr(null);
      setOcrFeedback(null);
      setReviewFields({});
      setReplacingReceipt(false);
      scan(captured);
    }
  };

  const useCameraPhoto = (file: ReceiptCaptureFile) => {
    setReceipt(file);
    setOcr(null);
    setOcrFeedback(null);
    setReviewFields({});
    setReplacingReceipt(false);
    setCameraVisible(false);
    scan(file);
  };

  const scan = async (targetReceipt?: ReceiptCaptureFile) => {
    const fileToScan = targetReceipt || receipt;
    if (!fileToScan || scanning) return;
    try {
      setScanning(true);
      setOcr(null);
      setOcrFeedback({ tone: 'info', message: 'Scanning receipt with OCR…' });
      const result = await expenseService.previewReceiptOcr(fileToScan);
      if (result.status !== 'COMPLETED') {
        const isNotConfigured = result.status === 'NOT_CONFIGURED';
        const inferred = inferReceiptDetailsFromFilename(fileToScan.name);

        const updates: Partial<typeof f> = {};
        if (inferred.vendor && !f.vendor) updates.vendor = inferred.vendor;
        if (inferred.amount && !f.amount) updates.amount = inferred.amount;
        if (inferred.suggestedName && !f.name) updates.name = inferred.suggestedName;
        if (inferred.invoiceNumber && !f.invoiceNumber) updates.invoiceNumber = inferred.invoiceNumber;
        if (inferred.date) {
          try {
            updates.date = new Date(`${inferred.date}T00:00:00`);
          } catch {}
        }
        if (Object.keys(updates).length > 0) {
          setF((prev) => ({ ...prev, ...updates }));
        }

        setOcrFeedback({
          tone: 'warning',
          message: isNotConfigured
            ? 'Local receipt OCR is not configured on this server. Receipt is attached — please enter or review the bill details on the next step.'
            : (result.error || 'Receipt data could not be extracted. Enter details manually on the next step.'),
        });
        return;
      }

      const data = result.result;
      setOcr(data);

      const updates: Partial<typeof f> = {};
      const confidenceFor = (field: string, aliases: string[] = []) => {
        const names = [field, ...aliases];
        for (const name of names) {
          const details = data?.fieldProvenance?.[name] || data?.fieldConfidence?.[name];
          const score = details?.confidence ?? details?.score;
          if (score != null) return score;
        }
        return null;
      };
      const needsReview = (field: string, aliases: string[] = []) => {
        const confidence = confidenceFor(field, aliases);
        const hasConflict = data?.warnings?.some((warning: any) => warning?.code === 'OCR_FIELD_CONFLICT');
        return (confidence != null && confidence < 80) || Boolean(hasConflict);
      };

      // 1. Expense Name: Populate if genuine purpose is known
      const genericFallbacks = [
        'Receipt Expense',
        'UPI Payment',
        'Bank Transfer',
        'Other Expense',
        'Payment Screenshot',
      ];
      const rawName =
        data?.expenseName ||
        data?.explicitNotes ||
        data?.suggestedExpenseName;
      const isGeneric =
        !rawName ||
        genericFallbacks.some((g) => rawName.toLowerCase().includes(g.toLowerCase())) ||
        rawName.toLowerCase().startsWith('expense -') ||
        rawName.toLowerCase().startsWith('expense_');
      const isJustVendor =
        rawName && data?.merchant && rawName.trim().toLowerCase() === data.merchant.trim().toLowerCase();

      if (!f.name.trim() && rawName && !isGeneric && !isJustVendor) {
        updates.name = rawName;
      }

      // 2. Vendor / Payee Name (Header, Signature block or Payee)
      if (data?.merchant || data?.payeeUpiId) {
        updates.vendor = data.merchant || data.payeeUpiId;
      }

      // 3. Keep document and payment identifiers separate.
      if (data?.receiptNumber || data?.invoiceNumber || data?.billNumber || data?.orderId) {
        updates.invoiceNumber = data.receiptNumber || data.invoiceNumber || data.billNumber || data.orderId;
      }
      if (data?.transactionReference || data?.transactionId) {
        updates.transactionReference = data.transactionReference || data.transactionId;
      }

      // 4. Receipt / Expense Date
      if ((data?.expenseDate || data?.receiptDate) && /^\d{4}-\d{2}-\d{2}$/.test(data.expenseDate || data.receiptDate || '')) {
        const dStr = data.expenseDate || data.receiptDate;
                const parsedD = new Date(`${dStr}T00:00:00`);
        const now = new Date();
        const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        if (!isNaN(parsedD.getTime()) && parsedD <= now && parsedD >= oneYearAgo) {
          updates.date = parsedD;
        }
      }

      // 5. Total Amount
      if (data?.totalAmount != null) {
        updates.amount = String(data.totalAmount);
      } else if (data?.totalMinor != null) {
        updates.amount = String(data.totalMinor / 100);
      }

      // 6. Category & Type
      if (data?.suggestedExpenseType && types.some((t) => t.value === data.suggestedExpenseType)) {
        updates.type = data.suggestedExpenseType;
        updates.category = data.suggestedCategory || categoryMap[data.suggestedExpenseType] || 'Other';
      } else if (data?.suggestedCategory) {
        updates.category = data.suggestedCategory;
      }

      // 7. Payment Method
      if (data?.paymentMethod && methods.some((m) => m.value === data.paymentMethod)) {
        updates.method = data.paymentMethod;
      } else if (data?.isPaymentScreenshot) {
        updates.method = 'UPI';
      }

      // 8. Payment Settlement Status
      if (data?.settlement === 'PAID') {
        updates.settlement = 'PAID';
      }

      setF((prev) => ({ ...prev, ...updates }));
      setReviewFields({
        vendor: needsReview('merchant'),
        invoiceNumber: needsReview('receiptNumber', ['reference']),
        transactionReference: needsReview('transactionReference', ['reference']),
        date: needsReview('receiptDate', ['date']),
        amount: needsReview('totalMinor', ['total']),
      });
      setFieldErrors({});

      const entered: string[] = [];
      if (updates.vendor) entered.push(`Vendor (${updates.vendor})`);
      if (updates.invoiceNumber) entered.push(`Bill #${updates.invoiceNumber}`);
      if (updates.transactionReference) entered.push(`Transaction #${updates.transactionReference}`);
      if (updates.amount) entered.push(`Amount (₹${updates.amount})`);
      if (updates.date) entered.push('Date');
      if (updates.name) entered.push(`Name (${updates.name})`);

      setOcrFeedback({
        tone: 'success',
        message:
          entered.length > 0
            ? `Extracted ${entered.join(', ')} from receipt.`
            : 'Receipt processed successfully. Proceeding to review details…',
      });

      if (data.merchant) {
        setF((prev) => ({ ...prev, name: prev.name || data.merchant }));
      }
      setTimeout(() => {
        setCurrentSlide(1);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }, 700);
    } catch (error: any) {
      setOcrFeedback({ tone: 'warning', message: error?.message || 'Unable to scan this receipt. Enter details manually on the next step.' });
    } finally {
      setScanning(false);
    }
  };


  // Android back returns to the receipt step instead of discarding the entered details.
  useBackInterceptor(() => {
    if (currentSlide === 0) return false;
    setCurrentSlide(0);
    return true;
  });

  const handleNextSlide = () => {
    setCurrentSlide(1);
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  };

  const save = async () => {
    if (saving) return;
    const errors: { name?: string; amount?: string; category?: string } = {};

    const resolvedName = f.name.trim() || f.vendor.trim() || categoryMap[f.type] || 'Expense';

    const finalAmount = Number(f.amount) || 0;

    if (finalAmount <= 0) {
      errors.amount = 'Total amount must be greater than zero.';
    }

    if (f.type === 'OTHER' && !f.category.trim()) {
      errors.category = 'Please specify a category when "Other expense" is selected.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors, ['amount', 'name', 'category']);
      return;
    }

    try {
      setSaving(true);
      const id = createOperationId();
      const effectiveCategory =
        f.type === 'OTHER' ? f.category.trim() : categoryMap[f.type] || 'Other';

      const ALLOWED_PAYMENT_APPS = ['GOOGLE_PAY', 'PHONEPE', 'BHIM', 'PAYTM', 'OTHER_UPI_APP', 'NETBANKING', 'NOT_SPECIFIED'];
      const rawApp = ocr?.paymentApplication || (f.method === 'BANK_TRANSFER' ? 'NETBANKING' : 'NOT_SPECIFIED');
      const safePaymentApp = ALLOWED_PAYMENT_APPS.includes(rawApp) ? rawApp : 'NOT_SPECIFIED';

      const r: any = await expenseService.create({
        idempotencyKey: id,
        name: resolvedName,
        expenseType: f.type,
        category: effectiveCategory,
        expenseDate: f.date.toISOString(),
        subtotal: finalAmount,
        cgst: 0,
        sgst: 0,
        taxAmount: 0,
        additionalCharges: 0,
        invoiceNumber: f.invoiceNumber.trim() || undefined,
        vendor: (f.vendor.trim() || ocr?.merchant) ? { name: f.vendor.trim() || ocr?.merchant } : undefined,
        items: [],
        initialPayment:
          f.settlement === 'PAID'
            ? {
                idempotencyKey: id + ':PAYMENT',
                amount: finalAmount,
                paymentMethod: f.method,
                paymentApplication: safePaymentApp,
                fundingSource: funding(f.method),
                paymentDate: f.date.toISOString(),
                transactionReference: f.transactionReference.trim() || undefined,
                autoReconcile: true,
              }
            : undefined,
      });

      const getPeriodForDate = (date: Date): string => {
        const now = new Date();
        const d = new Date(date);
        if (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth() &&
          d.getDate() === now.getDate()
        ) {
          return 'TODAY';
        }
        const day = now.getDay();
        const diff = (day === 0 ? -6 : 1) - day;
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 0, 0, 0, 0);
        const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
        if (d >= startOfWeek && d <= endOfWeek) {
          return 'WEEKLY';
        }
        if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
          return 'MONTHLY';
        }
        if (d.getFullYear() === now.getFullYear()) {
          return 'YEARLY';
        }
        return 'ALL_TIME';
      };

      const targetPeriod = getPeriodForDate(f.date);

      let uploadFailed = false;
      if (receipt) {
        try {
          await expenseService.uploadAttachment(r._id, receipt);
        } catch (attErr: any) {
          uploadFailed = true;
          console.warn('Expense attachment upload failed:', attErr);
        }
      }

      const handleReturnToExpenses = () => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(resident)/admin/billing/expenses' as any);
        }
      };

      if (uploadFailed) {
        Alert.alert(
          'Expense Saved',
          'Expense was recorded successfully, but the receipt attachment could not be uploaded. You can re-upload it later from expense details.',
          [{ text: 'OK', onPress: handleReturnToExpenses }]
        );
      } else {
        handleReturnToExpenses();
      }
    } catch (e: any) {
      Alert.alert('Cannot save expense', e.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const hasReviewFields = Object.values(reviewFields).some(Boolean);

  const sectionHeader = (IconComponent: typeof FileText, title: string, caption: string) => (
    <View className="flex-row items-center gap-3">
      <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center">
        <Icon as={IconComponent as any} size={20} className="text-primary" />
      </View>
      <View className="flex-1 min-w-0">
        <Text accessibilityRole="header" className="text-base font-semibold text-foreground">{title}</Text>
        <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
          {caption}
        </Text>
      </View>
    </View>
  );

  const feedbackTone =
    ocrFeedback?.tone === 'error' ? 'danger' : ocrFeedback?.tone === 'success' ? 'success' : 'warning';

  return (
    <ScreenShell
      title="Record Expense"
      subtitle="Record a community bill, invoice, or purchase"
      iconName="Receipt"
      showBackButton
      hideBottomNav={true}
    >
      {/* =========================================================================
          TWO-SLIDE PAGE INDICATOR
         ========================================================================= */}
      <View className="bg-card border-b border-border py-3">
        <ResponsiveContainer size="form">
          <View className="flex-row items-center gap-2 mb-2">
            {[0, 1].map((idx) => {
              const isActive = idx === currentSlide;
              const isCompleted = idx < currentSlide;
              return (
                <Pressable
                  accessibilityState={{ selected: !!(isCompleted || isActive) }}
                  key={idx}
                  onPress={() => {
                    setCurrentSlide(idx as 0 | 1);
                  }}
                  hitSlop={{ top: 18, bottom: 18 }}
                  className={`h-2 flex-1 rounded-full ${
                    isCompleted || isActive ? 'bg-primary' : 'bg-muted'
                  } active:opacity-70`}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to Slide ${idx + 1}`}
                />
              );
            })}
          </View>
          <View className="flex-row justify-between items-center gap-2">
            <Text className="text-sm font-semibold text-foreground flex-1 min-w-0" numberOfLines={1}>
              {currentSlide === 0 ? '1. Upload Receipt & Scan' : '2. Extracted Details & Save'}
            </Text>
            <Text className="text-2xs font-semibold text-muted-foreground">
              Step {currentSlide + 1} of 2
            </Text>
          </View>
        </ResponsiveContainer>
      </View>

      <KeyboardAwareScrollView {...screenScrollProps}
        ref={scrollViewRef}
        className="flex-1"
        contentContainerClassName="pb-28 pt-2"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer size="form" className="gap-4">
        {/* =========================================================================
            SLIDE 1: RECEIPT UPLOAD ONLY (PAGE 1)
           ========================================================================= */}
        {currentSlide === 0 && (
          <>
            {/* RECEIPT PROOF & OCR SCAN */}
            <View className="rounded-3xl bg-card border border-border p-4 gap-4 shadow-sm">
              {sectionHeader(
                FileText,
                'Receipt / Proof (Optional)',
                'Upload or capture a bill to auto-fill details via OCR'
              )}

              {receipt ? (
                <View className="gap-3 rounded-xl bg-muted p-3">
                  <View className="flex-row items-center justify-between">
                    <Text className="me-2 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
                      {receipt.name}
                    </Text>
                    <View className="flex-row gap-4">
                      <Pressable
                        onPress={() => setReplacingReceipt((value) => !value)}
                        hitSlop={12}
                        accessibilityRole="button"
                        className="active:opacity-70 min-h-[2.75rem] justify-center"
                      >
                        <Text className="text-xs font-bold text-primary-ink">Replace</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setReceipt(null);
                          setOcr(null);
                          setOcrFeedback(null);
                          setReplacingReceipt(false);
                        }}
                        hitSlop={12}
                        accessibilityRole="button"
                        className="active:opacity-70 min-h-[2.75rem] justify-center"
                      >
                        <Text className="text-xs font-bold text-danger">Remove</Text>
                      </Pressable>
                    </View>
                  </View>

                  {replacingReceipt ? (
                    <View className="flex-row gap-2">
                      <Button variant="outline" size="sm" onPress={pick} leftIcon={UploadCloud} className="flex-1" textClassName="text-xs">
                        Upload File
                      </Button>
                      <Button variant="outline" size="sm" onPress={() => setCameraVisible(true)} leftIcon={Camera} className="flex-1" textClassName="text-xs">
                        Take Photo
                      </Button>
                    </View>
                  ) : null}

                  {scanning ? (
                    <Button loading disabled size="sm" textClassName="text-xs">
                      Scanning & Extracting Data…
                    </Button>
                  ) : ocr ? (
                    <View className="flex-row gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        onPress={handleNextSlide}
                        rightIcon={ArrowRight}
                        className="flex-1"
                        textClassName="text-xs"
                      >
                        Review Extracted Details
                      </Button>
                      <Button variant="outline" size="sm" onPress={() => scan()} leftIcon={RefreshCw} textClassName="text-xs">
                        Re-scan
                      </Button>
                    </View>
                  ) : ocrFeedback && ocrFeedback.tone !== 'info' ? (
                    <View className="flex-row gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        onPress={handleNextSlide}
                        rightIcon={ArrowRight}
                        className="flex-1"
                        textClassName="text-xs"
                      >
                        Proceed to Enter Details
                      </Button>
                      <Button variant="outline" size="sm" onPress={() => scan()} leftIcon={RefreshCw} textClassName="text-xs">
                        Retry Scan
                      </Button>
                    </View>
                  ) : (
                    <View className="flex-row gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        onPress={() => scan()}
                        leftIcon={FileText}
                        className="flex-1"
                        textClassName="text-xs"
                      >
                        Scan & Auto-Extract Details
                      </Button>
                      <Button variant="outline" size="sm" onPress={handleNextSlide} textClassName="text-xs">
                        Skip
                      </Button>
                    </View>
                  )}
                </View>
              ) : (
                <View className="flex-row gap-3">
                  <Button variant="secondary" onPress={pick} leftIcon={UploadCloud} className="flex-1 px-2" textClassName="text-xs">
                    Upload Receipt
                  </Button>
                  <Button
                    variant="secondary"
                    onPress={() => setCameraVisible(true)}
                    leftIcon={Camera}
                    className="flex-1 px-2"
                    textClassName="text-xs"
                  >
                    Take Photo
                  </Button>
                </View>
              )}

              {/* OCR Feedback Message */}
              {ocrFeedback ? (
                <View
                  className={`rounded-xl border p-3 ${
                    feedbackTone === 'danger'
                      ? 'border-danger/20 bg-danger-soft'
                      : feedbackTone === 'success'
                      ? 'border-success/20 bg-success-soft'
                      : 'border-warning/20 bg-warning-soft'
                  }`}
                >
                  <View className="flex-row items-start gap-3">
                    {ocrFeedback.tone === 'success' ? (
                      <Icon as={CheckCircle2} size={16} className="text-success mt-0.5 shrink-0" />
                    ) : (
                      <Icon as={AlertTriangle}
                        size={16}
                        className={
                          ocrFeedback.tone === 'error' ? 'text-danger mt-0.5 shrink-0' : 'text-warning mt-0.5 shrink-0'
                        }
                      />
                    )}
                    <View className="flex-1 gap-2">
                      <Text className="text-xs font-medium text-foreground">
                        {ocrFeedback.message}
                      </Text>
                      <Pressable
                        onPress={handleNextSlide}
                        className="flex-row items-center gap-2 pt-0.5 active:opacity-70"
                        hitSlop={12}
                        accessibilityRole="button"
                      >
                        <Text
                          className={`text-xs font-bold underline ${
                            feedbackTone === 'success'
                              ? 'text-success'
                              : feedbackTone === 'danger'
                              ? 'text-danger'
                              : 'text-warning'
                          }`}
                        >
                          {ocrFeedback.tone === 'success'
                            ? 'Review details on Next Step →'
                            : 'Enter details on Next Step →'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>

            {/* SLIDE 1 ACTION: NEXT STEP */}
            <View className="pt-2 pb-6">
              <Button
                variant={receipt ? 'outline' : 'default'}
                size="lg"
                onPress={handleNextSlide}
                rightIcon={ArrowRight}
                className="w-full"
              >
                {ocr
                  ? 'Next: Review Extracted Details'
                  : receipt
                  ? 'Next: Enter Bill Details Manually'
                  : 'Skip Receipt & Enter Manually'}
              </Button>
            </View>
          </>
        )}

        {/* =========================================================================
            SLIDE 2: ALL EXTRACTED & NECESSARY DETAILS (PAGE 2)
           ========================================================================= */}
        {currentSlide === 1 && (
          <>
            {/* SECTION 1: EXTRACTED BILL SPECIFICATIONS */}
            <View className="rounded-3xl bg-card border border-border p-4 gap-4 shadow-sm">
              {sectionHeader(
                DollarSign,
                'Bill Specifications',
                'Vendor, document number, payment reference, date, and total'
              )}

              {hasReviewFields && (
                <View className="flex-row items-start gap-3 rounded-2xl bg-warning-soft p-3">
                  <Icon as={AlertTriangle} size={16} className="mt-0.5 shrink-0 text-warning" />
                  <Text className="flex-1 text-xs font-medium text-foreground">
                    OCR values are pre-filled. Please confirm fields highlighted in amber before saving.
                  </Text>
                </View>
              )}

              {/* Vendor / Payee */}
              <TextInput
                label="Vendor / Payee Name"
                value={f.vendor}
                placeholder="Enter vendor or payee name"
                status={reviewFields.vendor ? 'incomplete' : 'idle'}
                helperText={reviewFields.vendor ? 'OCR detected this value. Please verify it.' : undefined}
                onChangeText={(v) => set('vendor', v)}
              />

              <TextInput
                label="Invoice # / Bill # / Order ID"
                value={f.invoiceNumber}
                placeholder="Enter invoice or bill number"
                status={reviewFields.invoiceNumber ? 'incomplete' : 'idle'}
                helperText={reviewFields.invoiceNumber ? 'OCR detected this document number. Please verify it.' : undefined}
                onChangeText={(v) => set('invoiceNumber', v)}
              />

              {(Boolean(f.transactionReference) || Boolean(ocr?.isPaymentScreenshot) || Boolean(ocr?.transactionReference)) && (
                <TextInput
                  label="Transaction ID / UTR / RRN"
                  value={f.transactionReference}
                  placeholder="Enter UPI, bank, or payment reference"
                  status={reviewFields.transactionReference ? 'incomplete' : 'idle'}
                  helperText={reviewFields.transactionReference ? 'OCR detected this payment reference. Please verify it.' : undefined}
                  onChangeText={(v) => set('transactionReference', v)}
                />
              )}

              {/* Expense Date */}
              <View className="gap-2">
                <DatePicker
                  label="Bill / Expense Date"
                  value={f.date}
                  onChange={(v) => v && set('date', v)}
                />
                {reviewFields.date && <Text className="text-2xs font-medium text-warning">OCR date detected — please verify.</Text>}
              </View>
              {/* Total Amount (Required) */}
              <View ref={setFieldRef('amount')} collapsable={false}>
                <TextInput
                  ref={setInputRef('amount')}
                  label="Total Amount (₹)"
                  required
                  keyboardType="decimal-pad"
                  value={f.amount}
                  error={fieldErrors.amount}
                  status={reviewFields.amount ? 'incomplete' : 'idle'}
                  placeholder="0.00"
                  helperText={
                    reviewFields.amount
                      ? 'OCR detected this total. Please verify it.'
                      : f.amount
                      ? `Recorded as ₹${Number(f.amount || 0).toFixed(2)}`
                      : undefined
                  }
                  onChangeText={(v) => {
                    set('amount', v);
                    if (fieldErrors.amount) setFieldErrors((e) => ({ ...e, amount: undefined }));
                  }}
                />
              </View>
            </View>

            {/* SECTION 2: CLASSIFICATION & PURPOSE */}
            <View className="rounded-3xl bg-card border border-border p-4 gap-4 shadow-sm">
              {sectionHeader(
                FileEdit,
                'Classification',
                'Name and category for community accounting'
              )}

              {/* Expense Name (Required) */}
              <TextInput
                label="Expense Name"
                required
                value={f.name}
                error={fieldErrors.name}
                placeholder="Enter expense name or purpose"
                onChangeText={(v) => {
                  set('name', v);
                  if (fieldErrors.name) setFieldErrors((e) => ({ ...e, name: undefined }));
                }}
              />

              {/* Expense Type */}
              <DropdownSelect
                label="Expense Type"
                required
                options={types}
                value={f.type}
                onValueChange={handleTypeChange}
              />

              {/* Custom Category if OTHER */}
              {f.type === 'OTHER' ? (
                <View ref={setFieldRef('category')} collapsable={false}>
                  <TextInput
                    ref={setInputRef('category')}
                    label="Custom Category"
                    required
                    value={f.category}
                    error={fieldErrors.category}
                    placeholder="Enter custom category"
                    onChangeText={(v) => {
                      set('category', v);
                      if (fieldErrors.category) setFieldErrors((e) => ({ ...e, category: undefined }));
                    }}
                  />
                </View>
              ) : null}
            </View>

            {/* SECTION 3: PAYMENT & SETTLEMENT */}
            <View className="rounded-3xl bg-card border border-border p-4 gap-4 shadow-sm">
              {sectionHeader(
                CreditCard,
                'Payment & Settlement',
                'Method of transaction and payment status'
              )}

              <DropdownSelect
                label="Payment Method"
                required
                options={methods}
                value={f.method}
                onValueChange={(v) => set('method', v)}
              />

              <View>
                <Text className="text-xs font-semibold text-foreground mb-2">Payment Status</Text>
                <View className="flex-row rounded-full bg-muted p-1">
                  <Pressable
                    onPress={() => set('settlement', 'PAID')}
                    className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-lg ${
                      f.settlement === 'PAID' ? 'bg-success-soft' : 'bg-transparent'
                    } active:opacity-70`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: f.settlement === 'PAID' }}
                    accessibilityLabel="Mark as Paid"
                  >
                    <Icon as={Check} size={14} className={f.settlement === 'PAID' ? 'text-success' : 'text-muted-foreground'} />
                    <Text
                      className={`text-xs font-bold ${
                        f.settlement === 'PAID' ? 'text-success' : 'text-muted-foreground'
                      }`}
                    >
                      Paid
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => set('settlement', 'UNPAID')}
                    className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-lg ${
                      f.settlement === 'UNPAID' ? 'bg-warning-soft' : 'bg-transparent'
                    } active:opacity-70`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: f.settlement === 'UNPAID' }}
                    accessibilityLabel="Mark as Unpaid"
                  >
                    <Text
                      className={`text-xs font-bold ${
                        f.settlement === 'UNPAID' ? 'text-warning' : 'text-muted-foreground'
                      }`}
                    >
                      Unpaid
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* SLIDE 2 ACTIONS: BACK & SAVE */}
            <View className="pt-2 pb-6 gap-3">
              {Object.keys(fieldErrors).length > 0 ? (
                <View accessibilityRole="alert" className="flex-row items-center gap-3 rounded-2xl bg-danger-soft p-3">
                  <Icon as={AlertTriangle} size={16} className="text-danger shrink-0" />
                  <Text className="text-xs font-semibold text-danger flex-1">
                    {Object.values(fieldErrors)[0]}
                  </Text>
                </View>
              ) : null}

              <View className="flex-row gap-3">
                <Button
                  variant="outline"
                  size="lg"
                  onPress={() => setCurrentSlide(0)}
                  leftIcon={ArrowLeft}
                  className="flex-1 px-2"
                >
                  Back
                </Button>

                <Button
                  size="lg"
                  loading={saving}
                  disabled={saving}
                  onPress={save}
                  leftIcon={Receipt}
                  className="flex-[2] px-2"
                  adjustsFontSizeToFit
                >
                  {`Save Expense ${Number(f.amount) > 0 ? `(₹${Number(f.amount).toFixed(2)})` : ''}`}
                </Button>
              </View>
            </View>
          </>
        )}
        </ResponsiveContainer>
      </KeyboardAwareScrollView>

      {/* Live Camera Modal */}
      <ReceiptCameraCaptureModal
        visible={cameraVisible}
        onClose={() => setCameraVisible(false)}
        onCaptured={useCameraPhoto}
      />
    </ScreenShell>
  );
}
