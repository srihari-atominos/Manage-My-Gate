import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from '@/src/utils/safeRouter';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  FileCheck2,
  FileText,
  List,
  Receipt,
  Scan,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { useTheme } from '@/lib/theme/useTheme';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { DatePicker } from '@/components/common/DatePicker';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import expenseService from '../services/expenseService';
import { createOperationId } from '@/src/utils/idempotency';
import {
  buildGenericUpiUri,
  buildIosAppUri,
  getInstalledIosUpiApps,
  getUpiAppChoices,
  launchUpi,
  type IosUpiApp,
  type UpiAppChoice,
} from '../services/upiService';
import {
  getReceiptOcrAmount,
  getReceiptOcrTransactionReference,
} from '../utils/receiptOcrMapping';
import ReceiptCameraCaptureModal, { ReceiptCaptureFile } from '../components/ReceiptCameraCaptureModal';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
type Page = 'details' | 'receipt';

const typeOptions = [
  { label: 'Purchase for community', value: 'PURCHASE' },
  { label: 'Repairs & maintenance', value: 'REPAIRS_MAINTENANCE' },
  { label: 'Bills & utilities', value: 'BILLS_UTILITIES' },
  { label: 'Services & labour', value: 'SERVICES_LABOUR' },
  { label: 'Other expense', value: 'OTHER' },
];

const categoryMap: Record<string, string> = {
  PURCHASE: 'Purchase',
  REPAIRS_MAINTENANCE: 'Repairs & Maintenance',
  BILLS_UTILITIES: 'Bills & Utilities',
  SERVICES_LABOUR: 'Services & Labour',
  OTHER: 'Other',
};

const rupee = String.fromCharCode(0x20b9);
const formatCurrency = (value: number | string | null | undefined) =>
  rupee +
  Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface ExtractedItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  unit?: string;
  lineTotal?: number;
}

export default function PayOnlineExpenseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const [page, setPage] = useState<Page>('details');
  const shouldStackReceiptActions = viewportWidth < 430;

  // Page 1: Intake (Name & Type only)
  const [form, setForm] = useState({
    name: '',
    expenseType: 'PURCHASE',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Page 2: Receipt Photo/Screenshot & OCR Auto-Extraction
  const [receiptFile, setReceiptFile] = useState<{ uri: string; name?: string; type?: string; file?: any } | null>(null);
  const [cameraVisible, setCameraVisible] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState<Date>(new Date());
  const [payee, setPayee] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'BANK_TRANSFER'>('UPI');
  const [detectedApp, setDetectedApp] = useState<string | null>(null);
  const [items, setItems] = useState<ExtractedItem[]>([]);
  const [receiptOcrAmount, setReceiptOcrAmount] = useState<number | null>(null);
  const [ocrDescription, setOcrDescription] = useState('');
  const [ocrFeedback, setOcrFeedback] = useState<{ tone: 'info' | 'success' | 'warning' | 'error'; message: string } | null>(null);

  const operationId = useRef(createOperationId());

  const [payApps, setPayApps] = useState<UpiAppChoice[]>([]);
  useEffect(() => {
    let active = true;
    void getUpiAppChoices().then((apps) => {
      if (active) setPayApps(apps);
    });
    return () => {
      active = false;
    };
  }, []);

  const handlePayWith = async (app: UpiAppChoice) => {
    if (!form.name.trim()) {
      setErrors({ name: 'Please enter an expense name.' });
      return;
    }
    setBusy(true);
    try {
      const uri = buildGenericUpiUri({ note: form.name.trim() });
      if (app.iosApp) await Linking.openURL(buildIosAppUri(app.iosApp, uri));
      else await launchUpi(uri, 'upi', operationId.current, app.packageName);
    } catch (err) {
      console.warn('Could not open payment app:', err);
    } finally {
      setBusy(false);
    }
    setPage('receipt');
  };

  const setField = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  /**
   * Page 1 CTA: Opens external payment platform and navigates to the receipt screenshot page.
   * On Web: navigates to https://payments.google.com/gp/w/u/0/home/signup
   * On Mobile: opens the native UPI external app chooser (Google Pay, PhonePe, Paytm, etc.)
   */
  const handleReadyToPay = async () => {
    if (!form.name.trim()) {
      setErrors({ name: 'Please enter an expense name.' });
      return;
    }
    setBusy(true);

    try {
      const uri = buildGenericUpiUri({
        note: form.name.trim() || 'Expense Payment',
      });

      if (Platform.OS === 'ios') {
        // iPhone has no chooser: a plain upi:// link would open WhatsApp. Let the person pick.
        const apps = await getInstalledIosUpiApps();
        if (apps.length === 0) {
          Alert.alert(
            'No payment app found',
            'Install Google Pay, PhonePe, Paytm or BHIM, or pay another way and continue to upload the receipt.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Continue', onPress: () => setPage('receipt') },
            ]
          );
          return;
        }
        const open = async (app: IosUpiApp) => {
          try {
            await Linking.openURL(buildIosAppUri(app, uri));
          } catch (err) {
            console.warn('Could not open payment app:', err);
          }
          setPage('receipt');
        };
        if (apps.length === 1) {
          await open(apps[0]);
        } else {
          Alert.alert('Pay with', 'Choose your payment app', [
            ...apps.map((app) => ({ text: app.label, onPress: () => void open(app) })),
            { text: 'Cancel', style: 'cancel' as const },
          ]);
        }
        return;
      }

      await launchUpi(uri, 'upi', operationId.current);
    } catch (err: any) {
      console.warn('Could not launch external payment app:', err);
    } finally {
      setBusy(false);
    }
    // Advance to Page 2 (Receipt & Confirm) after the payment app was launched (Android / web)
    setPage('receipt');
  };

  // Upload file from device storage/gallery
  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
        copyToCacheDirectory: true,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset: any = res.assets[0];
        handleProcessReceipt({
          uri: asset.uri,
          name: asset.name || 'payment_screenshot.jpg',
          type: asset.mimeType || 'image/jpeg',
          file: asset.file,
        });
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not pick image.');
    }
  };

  // Capture live photo with camera
  const handleCameraPhoto = (file: ReceiptCaptureFile) => {
    setCameraVisible(false);
    handleProcessReceipt(file);
  };

  // Run OCR on the selected screenshot or live camera capture
  const handleProcessReceipt = async (file: { uri: string; name?: string; type?: string; file?: any }) => {
    setReceiptFile(file);
    setOcrFeedback(null);
    try {
      setScanning(true);
      const response: any = await expenseService.previewReceiptOcr({
        uri: file.uri,
        name: file.name || 'payment_receipt.jpg',
        type: file.type || 'image/jpeg',
        file: file.file,
      });

      if (response?.status !== 'COMPLETED' || !response.result) {
        setOcrFeedback({
          tone: 'warning',
          message: response?.error || 'Receipt scanned. Please check or enter the amount and reference below.',
        });
        return;
      }

      const data = response.result;
      const extracted: string[] = [];

      // Prefer the canonical minor-unit total and never treat OCR zero as a paid amount.
      const ocrAmount = getReceiptOcrAmount(data);
      if (ocrAmount) {
        const parsedAmount = ocrAmount;
        setAmount(parsedAmount);
        setReceiptOcrAmount(Number(parsedAmount));
        extracted.push(`Amount: ${rupee}${parsedAmount}`);
      }

      // Extract Invoice / Bill Number from OCR
      if (data.receiptNumber) {
        setInvoiceNumber(data.receiptNumber);
        extracted.push(`Invoice: ${data.receiptNumber}`);
      }

      // OCR providers use different explicit names for the same transaction ID.
      const transactionReference = getReceiptOcrTransactionReference(data);
      if (transactionReference) {
        setReference(transactionReference);
        extracted.push(`UTR: ${transactionReference}`);
      }

      // Extract Date from OCR
      const effectiveDateStr = data.expenseDate || data.receiptDate;
      if (effectiveDateStr) {
        const d = new Date(`${effectiveDateStr}T00:00:00`);
        if (!isNaN(d.getTime())) setPaymentDate(d);
        extracted.push(`Date: ${effectiveDateStr}`);
      }

      // Extract Merchant / Payee from OCR
      if (data.merchant || data.payeeUpiId) {
        const vendorName = data.merchant || data.payeeUpiId;
        setPayee(vendorName);
        extracted.push(`Payee: ${vendorName}`);
      }

      // Extract Description / Notes
      const notesVal = data.notes || data.suggestedNotes || data.description || '';
      if (notesVal) {
        setOcrDescription(notesVal);
      }

      // If suggested name is available and current name is empty or placeholder
      if (data.suggestedExpenseName && (!form.name.trim() || form.name === 'Online Expense')) {
        setField('name', data.suggestedExpenseName);
      }

      if (data.paymentMethod === 'BANK_TRANSFER') {
        setPaymentMethod('BANK_TRANSFER');
      } else {
        setPaymentMethod('UPI');
      }

      if (data.paymentApplication) {
        setDetectedApp(data.paymentApplication);
      }

      // Extract Line Items
      if (Array.isArray(data.items) && data.items.length > 0) {
        const parsedItems: ExtractedItem[] = data.items.map((it: any) => ({
          itemName: it.itemName || 'Item',
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPriceMinor != null ? (it.unitPriceMinor / 100).toFixed(2) : 0),
          unit: 'Unit',
          lineTotal: Number(it.amountMinor != null ? (it.amountMinor / 100).toFixed(2) : 0),
        }));
        setItems(parsedItems);
        extracted.push(`${parsedItems.length} items`);
      }

      setOcrFeedback({
        tone: 'success',
        message: extracted.length > 0
          ? `OCR auto-extracted: ${extracted.join(' · ')}`
          : 'Receipt scanned. Please verify amount and details below.',
      });
    } catch (error: any) {
      setOcrFeedback({
        tone: 'warning',
        message: error?.message || 'Unable to scan automatically. You can enter details manually below.',
      });
    } finally {
      setScanning(false);
    }
  };

  const numAmount = Number(amount);


  const saveExpenseAsPaid = async () => {
    if (saving) return;
    if (scanning) {
      Alert.alert('Receipt is still being scanned', 'Wait for receipt processing to finish, then review and save the expense.');
      return;
    }
    if (!form.name.trim()) {
      Alert.alert('Expense name required', 'Enter what this payment was for before saving.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      Alert.alert('Valid amount required', 'Enter the amount paid before saving.');
      return;
    }

    // Receipt verification check: If a receipt was provided with an extracted paid amount,
    // the admin must ensure the receipt paid amount and manually entered amount match before accepting as verified.
    if (receiptOcrAmount !== null && Number.isFinite(receiptOcrAmount) && receiptOcrAmount > 0) {
      const diff = Math.abs(numAmount - receiptOcrAmount);
      if (diff > 0.01) {
        Alert.alert(
          'Receipt Amount Mismatch',
          `The manually entered amount (${formatCurrency(numAmount)}) does not match the receipt paid amount (${formatCurrency(receiptOcrAmount)}).\n\nBoth amounts must be identical to be accepted as verified.`
        );
        return;
      }
    }
    try {
      setSaving(true);
      setSaveError(null);
      const finalAmount = numAmount;
      const effectiveCategory = categoryMap[form.expenseType] || 'Other';
      const finalName = form.name.trim() || 'Online Expense';
      const isoDate = paymentDate instanceof Date && !isNaN(paymentDate.getTime())
        ? paymentDate.toISOString()
        : new Date().toISOString();

      // Check if line items total matches the final amount
      const itemsSum = items.reduce((sum, it) => sum + (it.quantity * it.unitPrice), 0);
      const itemsMatch = items.length > 0 && Math.abs(itemsSum - finalAmount) < 0.05;

      const notesToSave = ocrDescription || (items.length > 0 ? items.map((it) => `${it.quantity}x ${it.itemName}`).join(', ') : undefined);

      const newExpense: any = await expenseService.create({
        idempotencyKey: operationId.current,
        name: finalName,
        expenseType: form.expenseType,
        category: effectiveCategory,
        description: notesToSave,
        expenseDate: isoDate,
        subtotal: finalAmount,
        taxAmount: 0,
        additionalCharges: 0,
        invoiceNumber: invoiceNumber.trim() || undefined,
        vendor: payee.trim() ? { name: payee.trim() } : undefined,
        items: itemsMatch
          ? items.map((it) => ({
              itemName: it.itemName,
              quantity: it.quantity,
              unit: it.unit || 'Unit',
              unitPrice: it.unitPrice,
            }))
          : undefined,
        initialPayment: {
          idempotencyKey: operationId.current + ':PAYMENT',
          amount: finalAmount,
          paymentMethod: paymentMethod,
          paymentApplication: detectedApp || (paymentMethod === 'BANK_TRANSFER' ? 'NETBANKING' : 'NOT_SPECIFIED'),
          fundingSource: 'COMMUNITY_BANK_ACCOUNT',
          paymentDate: isoDate,
          transactionReference: reference.trim() || undefined,
          autoReconcile: receiptOcrAmount !== null && Math.abs(numAmount - receiptOcrAmount) <= 0.01,
          reconciliationNote: receiptOcrAmount !== null && Math.abs(numAmount - receiptOcrAmount) <= 0.01
            ? 'Verified by matching receipt paid amount with entered amount'
            : undefined,
        },
      });

      if (receiptFile && newExpense?._id) {
        try {
          await expenseService.uploadAttachment(String(newExpense._id), receiptFile);
        } catch (uploadErr) {
          console.warn('Receipt attachment upload error:', uploadErr);
        }
      }

      // Immediately navigate back to Expenses screen with recency refresh
      router.replace({
        pathname: '/(resident)/admin/billing/expenses',
        params: { refresh: String(Date.now()) },
      } as any);
    } catch (error: any) {
      const errMsg = error?.response?.data?.message || error?.message || 'Could not save expense. Please verify details.';
      setSaveError(errMsg);
      Alert.alert('Could not save expense', errMsg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell
      title={page === 'details' ? 'Pay Online' : 'Receipt & Confirm'}
      subtitle={form.name.trim() ? form.name.trim() : 'New Online Expense'}
      iconName="CreditCard"
      showBackButton
      hideBottomNav
      onBackPress={() => {
        if (page === 'receipt') setPage('details');
        else router.back();
      }}
    >
      {/* 2-Step Flow Indicator */}
      <View className="bg-card border-b border-border py-3">
        <ResponsiveContainer size="form">
          <View className="flex-row items-center gap-2 mb-2">
            <View className="h-2 flex-1 rounded-full bg-primary" />
            <View className={`h-2 flex-1 rounded-full ${page === 'receipt' ? 'bg-primary' : 'bg-muted'}`} />
          </View>
          <View className="flex-row justify-between items-center gap-2">
            <Text className="text-sm font-semibold text-foreground flex-1 min-w-0" numberOfLines={1}>
              {page === 'details' ? '1. Expense Details' : '2. Receipt Proof & Confirm'}
            </Text>
            <Text className="text-2xs font-semibold text-muted-foreground">
              Step {page === 'details' ? '1' : '2'} of 2
            </Text>
          </View>
        </ResponsiveContainer>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView {...screenScrollProps}
          className="flex-1"
          contentContainerClassName="pb-32 pt-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ResponsiveContainer size="form" className="gap-4">
          {/* PAGE 1: Details (Expense Name & Type only) */}
          {page === 'details' && (
            <>
              <View className="gap-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center">
                    <CreditCard size={20} className="text-primary" />
                  </View>
                  <Text accessibilityRole="header" className="text-base font-semibold text-foreground">Expense Details</Text>
                </View>

                <TextInput
                  label="Expense Name"
                  required
                  value={form.name}
                  placeholder="e.g. Generator Diesel, Garden Maintenance"
                  error={errors.name}
                  onChangeText={(v) => setField('name', v)}
                />

                <DropdownSelect
                  label="Expense Type"
                  options={typeOptions}
                  value={form.expenseType}
                  onValueChange={(v) => setField('expenseType', v)}
                />
              </View>

              <View className="flex-row items-start gap-3 rounded-2xl bg-info-soft p-3">
                <Sparkles size={16} className="text-info mt-0.5" />
                <View className="flex-1">
                  <Text className="text-xs font-semibold text-foreground">Open External Payment Platform</Text>
                  <Text className="text-xs font-medium text-muted-foreground mt-0.5">
                    {payApps.length > 0
                      ? 'Tap your payment app. After paying, upload the screenshot or take a photo and the details are filled in for you.'
                      : 'Tapping "Ready to Pay" opens your external payment app directly. Then on the next page, upload your screenshot or take a live photo to auto-extract the payment details via OCR!'}
                  </Text>
                  {payApps.length > 0 && (
                    <View className="flex-row flex-wrap mt-3">
                      {payApps.map((app) => (
                        <Pressable
                          key={app.key}
                          disabled={busy}
                          onPress={() => void handlePayWith(app)}
                          accessibilityRole="button"
                          accessibilityLabel={`Pay with ${app.label}`}
                          className="w-1/4 items-center gap-1.5 py-2 active:opacity-60"
                        >
                          <View className="h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card">
                            {app.icon ? (
                              <Image source={{ uri: app.icon }} style={{ width: 40, height: 40 }} />
                            ) : (
                              <Text className="text-lg font-bold text-primary">{app.label.charAt(0)}</Text>
                            )}
                          </View>
                          <Text numberOfLines={1} className="text-[0.6875rem] text-foreground">{app.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              </View>

              <View className="gap-3 pt-2">
                <Button
                  size="lg"
                  loading={busy}
                  onPress={
                    payApps.length > 0
                      ? () => {
                          if (!form.name.trim()) setErrors({ name: 'Please enter an expense name.' });
                          else setPage('receipt');
                        }
                      : handleReadyToPay
                  }
                  rightIcon={ArrowRight}
                  className="w-full"
                >
                  {payApps.length > 0 ? 'Already paid? Add receipt' : 'Ready to Pay'}
                </Button>
                <Button variant="outline" onPress={() => router.back()} className="w-full">
                  Cancel
                </Button>
              </View>
            </>
          )}

          {/* PAGE 2: Receipt & Confirm (Live Camera Capture & Image Upload with OCR Auto-Extraction) */}
          {page === 'receipt' && (
            <>
              {/* Summary Card with Expense Name & Category */}
              <View className="gap-3 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-3 flex-1 min-w-0">
                    <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center">
                      <CreditCard size={20} className="text-primary" />
                    </View>
                    <Text accessibilityRole="header" className="text-base font-semibold text-foreground">Expense Details</Text>
                  </View>
                  <View className="rounded-full bg-muted px-3 py-1 shrink-0">
                    <Text className="text-2xs font-semibold text-muted-foreground">
                      {categoryMap[form.expenseType] || 'Other'}
                    </Text>
                  </View>
                </View>

                <TextInput
                  label="Paying For"
                  value={form.name}
                  placeholder="Expense name"
                  onChangeText={(v) => setField('name', v)}
                />
              </View>

              {/* Receipt Upload & Live Photo Capture Card */}
              <View className="gap-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-3 flex-1 min-w-0">
                    <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center">
                      <Scan size={20} className="text-primary" />
                    </View>
                    <Text
                      accessibilityRole="header"
                      className="flex-1 min-w-0 text-base font-semibold text-foreground"
                      numberOfLines={1}
                      minimumFontScale={0.8}
                    >
                      Payment Proof / Receipt
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1 rounded-md bg-primary/10 px-2 py-1 shrink-0">
                    <Sparkles size={12} className="text-primary" />
                    <Text className="text-micro font-bold tracking-widest text-primary-ink">OCR AUTO-EXTRACT</Text>
                  </View>
                </View>

                {/* Selected File Preview or Action Buttons */}
                {receiptFile ? (
                  <View className="gap-3 rounded-xl bg-muted p-3">
                    <View className="flex-row items-center gap-3">
                      {receiptFile.uri ? (
                        <Image accessible accessibilityLabel="Attached receipt" source={{ uri: receiptFile.uri }} className="h-16 w-16 rounded-lg bg-card" resizeMode="cover" />
                      ) : (
                        <View className="h-16 w-16 items-center justify-center rounded-lg bg-primary/10">
                          <Receipt size={24} className="text-primary" />
                        </View>
                      )}
                      <View className="flex-1 min-w-0">
                        <Text numberOfLines={1} className="text-sm font-semibold text-foreground">
                          {receiptFile.name || 'Payment Receipt'}
                        </Text>
                        <Text className="text-xs text-muted-foreground mt-0.5">Receipt attached</Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          setReceiptFile(null);
                          setReceiptOcrAmount(null);
                          setOcrFeedback(null);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Remove receipt"
                        className="h-touch w-touch items-center justify-center rounded-full active:bg-danger-soft"
                      >
                        <Trash2 size={20} className="text-danger" />
                      </Pressable>
                    </View>

                    {/* Change options */}
                    <View className="flex-row gap-2">
                      <Button
                        variant="outline"
                        leftIcon={UploadCloud}
                        onPress={handlePickDocument}
                        size="sm"
                        className="flex-1 px-2"
                        textClassName="text-xs"
                      >
                        Change File
                      </Button>
                      <Button
                        variant="outline"
                        leftIcon={Camera}
                        onPress={() => setCameraVisible(true)}
                        size="sm"
                        className="flex-1 px-2"
                        textClassName="text-xs"
                      >
                        Take New Photo
                      </Button>
                    </View>
                  </View>
                ) : (
                  <View className="gap-3">
                    <Text className="text-xs font-medium text-muted-foreground">
                      Capture a live photo of your receipt/payment screen or upload a screenshot to auto-fill the transaction details:
                    </Text>

                    <View className={shouldStackReceiptActions ? 'flex-col gap-3' : 'flex-row gap-3'}>
                      <Button
                        variant="secondary"
                        leftIcon={UploadCloud}
                        onPress={handlePickDocument}
                        className={shouldStackReceiptActions ? 'w-full' : 'flex-1'}
                        textClassName="text-xs"
                      >
                        Upload Receipt
                      </Button>

                      <Button
                        variant="secondary"
                        leftIcon={Camera}
                        onPress={() => setCameraVisible(true)}
                        className={shouldStackReceiptActions ? 'w-full' : 'flex-1'}
                        textClassName="text-xs"
                      >
                        Take Live Photo
                      </Button>
                    </View>
                  </View>
                )}

                {scanning && (
                  <View className="flex-row items-center gap-3 rounded-xl bg-muted p-3">
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text className="flex-1 text-xs font-semibold text-foreground">Extracting payment details from receipt with OCR…</Text>
                  </View>
                )}

                {ocrFeedback && (
                  <View
                    className={`flex-row items-start gap-3 rounded-xl border p-3 ${
                      ocrFeedback.tone === 'success'
                        ? 'border-success/20 bg-success-soft'
                        : ocrFeedback.tone === 'warning'
                        ? 'border-warning/20 bg-warning-soft'
                        : 'border-danger/20 bg-danger-soft'
                    }`}
                  >
                    {ocrFeedback.tone === 'success' ? (
                      <CheckCircle2 size={16} className="text-success mt-0.5" />
                    ) : (
                      <AlertTriangle size={16} className={ocrFeedback.tone === 'warning' ? 'text-warning mt-0.5' : 'text-danger mt-0.5'} />
                    )}
                    <Text className="flex-1 text-xs text-foreground font-medium">
                      {ocrFeedback.message}
                    </Text>
                  </View>
                )}
              </View>

              {/* Extracted Line Items Preview if available */}
              {items.length > 0 && (
                <View className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                  <View className="flex-row items-center gap-2 mb-1">
                    <List size={18} className="text-primary" />
                    <Text accessibilityRole="header" className="text-base font-semibold text-foreground">Extracted Line Items ({items.length})</Text>
                  </View>
                  {items.map((it, idx) => (
                    <View key={idx} className={`flex-row items-center justify-between gap-3 py-3 ${idx > 0 ? 'border-t border-border' : ''}`}>
                      <View className="flex-1 min-w-0">
                        <Text className="text-sm font-semibold text-foreground">{it.itemName}</Text>
                        <Text className="text-2xs font-medium text-muted-foreground">Qty: {it.quantity} × {formatCurrency(it.unitPrice)}</Text>
                      </View>
                      <Text className="text-sm font-semibold text-foreground">{formatCurrency(it.quantity * it.unitPrice)}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Extracted Details Review (Auto-filled by OCR, fully editable) */}
              {saveError && (
                <ErrorBanner message={saveError} onDismiss={() => setSaveError(null)} />
              )}

              <View className="gap-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-3 flex-1 min-w-0">
                    <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center">
                      <FileText size={20} className="text-primary" />
                    </View>
                    <Text
                      accessibilityRole="header"
                      className="flex-1 min-w-0 text-base font-semibold text-foreground"
                      numberOfLines={1}
                      minimumFontScale={0.8}
                    >
                      Extracted Details
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2 shrink-0">
                    <View className="rounded-full bg-muted px-2 py-1">
                      <Text className="text-2xs font-semibold text-muted-foreground">
                        {paymentMethod === 'BANK_TRANSFER' ? 'Bank Transfer' : 'UPI'}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1 rounded-full bg-success-soft px-2 py-1">
                      <Check size={12} className="text-success" />
                      <Text className="text-2xs font-bold text-success">Status: PAID</Text>
                    </View>
                  </View>
                </View>

                <TextInput
                  label="Paid To / Payee"
                  value={payee}
                  placeholder="Merchant or beneficiary name"
                  autoCapitalize="words"
                  helperText={payee ? 'Beneficiary or vendor extracted from proof' : 'Auto-filled from screenshot or enter manually'}
                  onChangeText={setPayee}
                />

                <TextInput
                  label="Amount Paid (₹)"
                  required
                  value={amount}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  helperText={amount ? `Recorded as ${formatCurrency(amount)}` : 'Auto-filled from screenshot or enter manually'}
                  onChangeText={setAmount}
                />

                {/* Receipt vs Manually Entered Money Verification Check */}
                {receiptOcrAmount !== null && Number.isFinite(receiptOcrAmount) && receiptOcrAmount > 0 && (
                  <View
                    className={`flex-row items-center gap-3 rounded-xl p-3 border ${
                      Number.isFinite(numAmount) && Math.abs(numAmount - receiptOcrAmount) <= 0.01
                        ? 'border-success/20 bg-success-soft'
                        : 'border-warning/20 bg-warning-soft'
                    }`}
                  >
                    {Number.isFinite(numAmount) && Math.abs(numAmount - receiptOcrAmount) <= 0.01 ? (
                      <ShieldCheck size={18} className="text-success shrink-0" />
                    ) : (
                      <AlertTriangle size={18} className="text-warning shrink-0" />
                    )}
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-foreground">
                        {Number.isFinite(numAmount) && Math.abs(numAmount - receiptOcrAmount) <= 0.01
                          ? 'Receipt Match: Verified'
                          : 'Receipt Match: Amount Mismatch'}
                      </Text>
                      <Text className="text-2xs font-medium text-muted-foreground mt-0.5">
                        {Number.isFinite(numAmount) && Math.abs(numAmount - receiptOcrAmount) <= 0.01
                          ? `Receipt paid money (${formatCurrency(receiptOcrAmount)}) matches manually entered money. Ready to accept as verified.`
                          : `Receipt paid money is ${formatCurrency(receiptOcrAmount)}. Both amounts must be identical to accept as verified.`}
                      </Text>
                    </View>
                  </View>
                )}

                <DatePicker
                  label="Payment Date"
                  value={paymentDate}
                  onChange={(d) => d && setPaymentDate(d)}
                />

                <TextInput
                  label="Transaction Reference / UTR"
                  value={reference}
                  placeholder="12-digit UTR, IMPS ref, or UPI ID"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  helperText="Extracted from bank transfer advice or UPI screenshot"
                  onChangeText={setReference}
                />

                <TextInput
                  label="Invoice / Bill Number"
                  value={invoiceNumber}
                  placeholder="e.g. INV-001"
                  autoCapitalize="characters"
                  helperText="Extracted invoice number from receipt"
                  onChangeText={setInvoiceNumber}
                />
              </View>

              {/* Final Confirm CTA */}
              <View className="gap-3 pt-2">
                <Button
                  loading={saving}
                  disabled={saving}
                  onPress={saveExpenseAsPaid}
                  size="lg"
                  className="w-full"
                  leftIcon={FileCheck2}
                >
                  Confirm & Save as Paid
                </Button>

                <Button variant="outline" onPress={() => setPage('details')} className="w-full">
                  Back to Details
                </Button>
              </View>
            </>
          )}
          </ResponsiveContainer>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Live Camera Modal for taking in-app receipt photos */}
      <ReceiptCameraCaptureModal
        visible={cameraVisible}
        onClose={() => setCameraVisible(false)}
        onCaptured={handleCameraPhoto}
      />
    </ScreenShell>
  );
}
