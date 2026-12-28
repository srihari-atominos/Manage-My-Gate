import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
    Linking,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import {
  Receipt,
  FileText,
  ExternalLink,
  CheckCircle2,
  CreditCard,
  Building,
  Calendar,
  Layers,
  Tag,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { DatePicker } from '@/components/common/DatePicker';
import { MarkExpensePaidSheet } from '../components/MarkExpensePaidSheet';
import expenseService from '../services/expenseService';
import { createOperationId } from '@/src/utils/idempotency';
import {
  UPI_APPS,
  buildUpiUri,
  launchUpi,
  parseUpiReturnResponse,
} from '../services/upiService';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const methods = [
  { label: 'UPI', value: 'UPI' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
  { label: 'Card', value: 'CARD' },
  { label: 'Other', value: 'OTHER' },
];

const apps = [
  { label: 'Google Pay', value: 'GOOGLE_PAY' },
  { label: 'PhonePe', value: 'PHONEPE' },
  { label: 'BHIM', value: 'BHIM' },
  { label: 'Other UPI app', value: 'OTHER_UPI_APP' },
  { label: 'Not specified', value: 'NOT_SPECIFIED' },
];

const funds = [
  { label: 'Community bank account', value: 'COMMUNITY_BANK_ACCOUNT' },
  { label: 'Petty cash', value: 'PETTY_CASH' },
  { label: 'Personal account', value: 'PERSONAL_ACCOUNT' },
  { label: 'Other', value: 'OTHER' },
];

const formatCurrency = (value: number | string | null | undefined) =>
  String.fromCharCode(0x20b9) + Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function ExpenseDetailsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { id, openPayOnline } = useLocalSearchParams<{
    id: string;
    openPayOnline?: string;
  }>();

  const [expense, setExpense] = useState<any>(null);
  const [error, setError] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [showMarkPaidSheet, setShowMarkPaidSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attachmentLoading, setAttachmentLoading] = useState<string | null>(null);

  // Online UPI attempt states
  const [onlineApp, setOnlineApp] = useState<any>(UPI_APPS[0]);
  const [attempt, setAttempt] = useState<any>(null);
  const [outcomeRef, setOutcomeRef] = useState('');
  const [returnedResponse, setReturnedResponse] = useState<any>(null);
  const [suggestedOutcome, setSuggestedOutcome] = useState<string | null>(null);
  const [outcomeSaving, setOutcomeSaving] = useState(false);
  const [showOnline, setShowOnline] = useState(false);

  const [payment, setPayment] = useState<any>({
    amount: '',
    paymentMethod: 'UPI',
    paymentApplication: 'NOT_SPECIFIED',
    fundingSource: 'COMMUNITY_BANK_ACCOUNT',
    paymentDate: new Date(),
    transactionReference: '',
  });

  const load = useCallback(() => {
    if (id) {
      expenseService
        .get(id)
        .then(setExpense)
        .catch((e: any) => setError(e?.message || 'Unable to load expense'));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (expense && openPayOnline === '1' && Number(expense.outstandingAmount) > 0) {
      setShowOnline(true);
    }
  }, [expense, openPayOnline]);

  useEffect(() => {
    if (!attempt) return;
    const handleReturn = ({ url }: { url: string }) => {
      const response = parseUpiReturnResponse(url);
      if (!response) return;
      setReturnedResponse(response);
      setOutcomeRef(
        response.referenceId ||
          response.approvalRefNo ||
          response.transactionId ||
          ''
      );
      setSuggestedOutcome(
        response.status === 'SUCCESS'
          ? 'COMPLETED'
          : response.status === 'FAILED' || response.status === 'CANCELLED'
          ? 'NOT_COMPLETED'
          : 'UNKNOWN'
      );
    };
    const subscription = Linking.addEventListener('url', handleReturn);
    return () => subscription.remove();
  }, [attempt]);

  const set = (key: string, value: any) =>
    setPayment((current: any) => ({ ...current, [key]: value }));

  const savePayment = async () => {
    try {
      setSaving(true);
      const amount = Number(payment.amount);
      if (
        !amount ||
        amount <= 0 ||
        amount > Number(expense.outstandingAmount)
      ) {
        throw new Error(
          'Payment amount must be positive and no greater than the outstanding balance.'
        );
      }
      await expenseService.recordPayment(String(id), {
        idempotencyKey: createOperationId(),
        amount,
        paymentMethod: payment.paymentMethod,
        paymentApplication:
          payment.paymentMethod === 'UPI'
            ? payment.paymentApplication
            : 'NOT_SPECIFIED',
        fundingSource: payment.fundingSource,
        paymentDate: payment.paymentDate.toISOString(),
        transactionReference: payment.transactionReference || undefined,
        autoReconcile: true,
      });
      setShowPayment(false);
      set('amount', '');
      load();
    } catch (e: any) {
      Alert.alert(
        'Cannot record payment',
        e?.message || 'Please check the payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  const payOnline = async () => {
    let createdAttempt: any = null;
    try {
      if (!expense.vendor?.upiId) {
        throw new Error(
          'This expense has no vendor UPI ID. Add the vendor payment address before paying online.'
        );
      }
      setSaving(true);
      const amount = Number(payment.amount || expense.outstandingAmount);
      const operationKey = createOperationId();
      const uri = buildUpiUri({
        vpa: expense.vendor?.upiId || '',
        name: expense.vendor?.name || 'Community vendor',
        amount,
        reference: 'NAHOM-' + operationKey,
        note: expense.name,
      });
      // Release any prior abandoned attempt on this expense before creating a new one
      const existingPending = expense.payments?.find(
        (p: any) =>
          p.recordType === 'ATTEMPT' &&
          ['CREATED', 'LAUNCHED'].includes(p.attemptStatus)
      );
      if (existingPending?._id) {
        try {
          await expenseService.updatePaymentAttemptOutcome(
            String(id),
            existingPending._id,
            { outcome: 'NOT_COMPLETED' }
          );
        } catch {}
      }

      try {
        createdAttempt = await expenseService.createPaymentAttempt(String(id), {
          idempotencyKey: operationKey,
          amount,
          paymentApplication: onlineApp.value,
          paymentMethod: 'UPI',
          fundingSource: payment.fundingSource,
        });
      } catch (attemptErr: any) {
        if (
          attemptErr?.message?.includes('reserved') ||
          attemptErr?.status === 409
        ) {
          const fresh: any = await expenseService.get(String(id));
          const stale = fresh.payments?.find(
            (p: any) =>
              p.recordType === 'ATTEMPT' &&
              ['CREATED', 'LAUNCHED'].includes(p.attemptStatus)
          );
          if (stale?._id) {
            await expenseService.updatePaymentAttemptOutcome(
              String(id),
              stale._id,
              { outcome: 'NOT_COMPLETED' }
            );
            createdAttempt = await expenseService.createPaymentAttempt(
              String(id),
              {
                idempotencyKey: createOperationId(),
                amount,
                paymentApplication: onlineApp.value,
                paymentMethod: 'UPI',
                fundingSource: payment.fundingSource,
              }
            );
          } else {
            throw attemptErr;
          }
        } else {
          throw attemptErr;
        }
      }
      setAttempt(createdAttempt);
      const nativeResult = await launchUpi(
        uri,
        onlineApp.scheme,
        String(createdAttempt._id),
        onlineApp.packageName
      );
      if (
        nativeResult?.raw &&
        (!nativeResult.attemptId ||
          nativeResult.attemptId === String(createdAttempt._id))
      ) {
        const response = parseUpiReturnResponse(nativeResult.raw);
        if (response) {
          setReturnedResponse(response);
          setOutcomeRef(
            response.referenceId ||
              response.approvalRefNo ||
              response.transactionId ||
              ''
          );
          setSuggestedOutcome(
            response.status === 'SUCCESS'
              ? 'COMPLETED'
              : response.status === 'FAILED' || response.status === 'CANCELLED'
              ? 'NOT_COMPLETED'
              : 'UNKNOWN'
          );
        }
      }
      setShowOnline(false);
    } catch (e: any) {
      if (createdAttempt?._id) {
        try {
          await expenseService.updatePaymentAttemptOutcome(
            String(id),
            createdAttempt._id,
            { outcome: 'NOT_COMPLETED' }
          );
          setAttempt(null);
        } catch {}
      }
      Alert.alert(
        'Unable to start payment',
        e?.message || 'Check the vendor UPI ID and selected app.'
      );
    } finally {
      setSaving(false);
    }
  };

  const saveOutcome = async (outcome: string) => {
    if (!attempt || outcomeSaving) return;
    try {
      setOutcomeSaving(true);
      if (outcome === 'COMPLETED') {
        await expenseService.recordPayment(String(id), {
          idempotencyKey: createOperationId(),
          amount: Number(attempt.amount),
          paymentMethod: 'UPI',
          paymentApplication: onlineApp?.value || 'OTHER_UPI_APP',
          fundingSource: payment.fundingSource || 'COMMUNITY_BANK_ACCOUNT',
          paymentDate: new Date().toISOString(),
          transactionReference: outcomeRef.trim() || undefined,
        });
      }
      await expenseService.updatePaymentAttemptOutcome(
        String(id),
        attempt._id,
        {
          outcome,
          transactionReference: outcomeRef.trim() || undefined,
          amount: Number(attempt.amount),
          response: returnedResponse || undefined,
        }
      );
      setAttempt(null);
      setOutcomeRef('');
      setReturnedResponse(null);
      setSuggestedOutcome(null);
      load();
    } catch (e: any) {
      Alert.alert('Could not save outcome', e?.message || 'Try again.');
    } finally {
      setOutcomeSaving(false);
    }
  };

  const downloadAttachment = async (attachment: any) => {
    try {
      setAttachmentLoading(attachment._id);
      await expenseService.downloadAttachment(String(id), attachment);
    } catch (e: any) {
      Alert.alert(
        'Cannot open attachment',
        e?.message || 'The document could not be opened.'
      );
    } finally {
      setAttachmentLoading(null);
    }
  };

  const statusVariant =
    expense?.settlementStatus === 'PAID'
      ? 'success'
      : expense?.settlementStatus === 'PARTIALLY_PAID'
      ? 'warning'
      : 'danger';

  const outstanding = Number(expense?.outstandingAmount);
  const hasTaxBreakdown =
    expense && (expense.cgst > 0 || expense.sgst > 0 || expense.taxAmount > 0);

  return (
    <ScreenShell
      title="Expense Details"
      subtitle="Community expense breakdown, attachments, and payment history."
      iconName="Receipt"
      loading={!expense && !error}
      showBackButton
    >
      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {expense ? (
        <KeyboardAwareScrollView {...screenScrollProps}
          className="flex-1"
          contentContainerClassName="pb-24 pt-2"
          showsVerticalScrollIndicator={false}
        >
          <ResponsiveContainer size="reading" className="gap-4">
            {/* Hero: identity + total */}
            <EnterView index={0} className="gap-3 rounded-3xl bg-navy p-5">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2 flex-1 min-w-0">
                  <Receipt size={16} color={colors.onNavy} />
                  <Text className="text-xs font-semibold text-navy-foreground/80 font-mono flex-1 min-w-0" numberOfLines={1}>
                    {expense.expenseNumber}
                  </Text>
                </View>
                <StatusBadge
                  label={String(expense.settlementStatus || 'UNPAID').replace(/_/g, ' ')}
                  variant={statusVariant}
                  size="sm"
                />
              </View>

              <View className="gap-1">
                <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-navy-foreground">
                  {expense.name}
                </Text>
                {expense.description ? (
                  <Text className="text-xs font-medium text-navy-foreground/70">
                    {expense.description}
                  </Text>
                ) : null}
              </View>

              <View className="gap-0.5 pt-1">
                <Text className="text-xs font-medium text-navy-foreground/70">
                  Total Amount:
                </Text>
                <Text
                  className="text-3xl font-extrabold tracking-tight text-navy-foreground"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatCurrency(expense.totalAmount)}
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-2 pt-1">
                <View className="flex-row items-center gap-2 rounded-md bg-navy-foreground/10 px-2 py-1">
                  <Tag size={12} color={colors.onNavy} />
                  <Text className="text-2xs font-semibold text-navy-foreground">
                    {expense.category || 'General'}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2 rounded-md bg-navy-foreground/10 px-2 py-1">
                  <Layers size={12} color={colors.onNavy} />
                  <Text className="text-2xs font-semibold text-navy-foreground capitalize">
                    {String(expense.expenseType || '').replace(/_/g, ' ').toLowerCase()}
                  </Text>
                </View>

                {expense.expenseDate ? (
                  <View className="flex-row items-center gap-2 rounded-md bg-navy-foreground/10 px-2 py-1">
                    <Calendar size={12} color={colors.onNavy} />
                    <Text className="text-2xs font-semibold text-navy-foreground">
                      {new Date(expense.expenseDate).toLocaleDateString()}
                    </Text>
                  </View>
                ) : null}
              </View>
            </EnterView>

            {/* Financial summary (receipt rows) */}
            <EnterView index={1} className="rounded-2xl bg-card border border-border p-4 shadow-xs">
              <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Financial Overview
              </Text>

              {expense.vendor?.name || expense.vendor?.upiId ? (
                <>
                  <View className="flex-row items-start gap-3 py-3">
                    <Icon as={Building} size={16} className="text-muted-foreground mt-0.5" />
                    <View className="flex-1 min-w-0 gap-0.5">
                      <Text className="text-sm font-semibold text-foreground">
                        Vendor: {expense.vendor?.name || 'Not specified'}
                      </Text>
                      {expense.vendor?.upiId ? (
                        <Text className="text-xs text-muted-foreground font-mono" numberOfLines={2}>
                          UPI: {expense.vendor.upiId}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View className="h-px bg-border" />
                </>
              ) : null}

              {hasTaxBreakdown ? (
                <>
                  <View className="py-3 gap-2">
                    <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                      Tax Breakdown
                    </Text>
                    {expense.subtotal != null && (
                      <View className="flex-row items-center justify-between gap-3">
                        <Text className="text-xs font-medium text-muted-foreground">Net Subtotal</Text>
                        <Text className="text-sm font-semibold text-foreground">{formatCurrency(expense.subtotal)}</Text>
                      </View>
                    )}
                    {expense.cgst > 0 && (
                      <View className="flex-row items-center justify-between gap-3">
                        <Text className="text-xs font-medium text-muted-foreground">CGST</Text>
                        <Text className="text-sm font-semibold text-foreground">{formatCurrency(expense.cgst)}</Text>
                      </View>
                    )}
                    {expense.sgst > 0 && (
                      <View className="flex-row items-center justify-between gap-3">
                        <Text className="text-xs font-medium text-muted-foreground">SGST</Text>
                        <Text className="text-sm font-semibold text-foreground">{formatCurrency(expense.sgst)}</Text>
                      </View>
                    )}
                    {expense.taxAmount > 0 && !(expense.cgst > 0 && expense.sgst > 0) && (
                      <View className="flex-row items-center justify-between gap-3">
                        <Text className="text-xs font-medium text-muted-foreground">Tax Amount</Text>
                        <Text className="text-sm font-semibold text-foreground">{formatCurrency(expense.taxAmount)}</Text>
                      </View>
                    )}
                  </View>
                  <View className="h-px bg-border" />
                </>
              ) : null}

              <View className="flex-row items-center justify-between gap-3 py-3">
                <Text className="text-xs font-medium text-muted-foreground">
                  Total Paid
                </Text>
                <Text className="text-sm font-semibold text-success shrink" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {formatCurrency(expense.recordedPaidAmount ?? expense.confirmedPaidAmount ?? 0)}
                </Text>
              </View>
              <View className="h-px bg-border" />

              <View className="flex-row items-center justify-between gap-3 py-3">
                <Text className="text-xs font-medium text-muted-foreground">
                  Payment Status
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  className={`text-sm font-semibold shrink ${
                    expense.settlementStatus === 'PAID'
                      ? 'text-success'
                      : expense.settlementStatus === 'PARTIALLY_PAID'
                      ? 'text-warning'
                      : 'text-danger'
                  }`}
                >
                  {expense.settlementStatus === 'PAID'
                    ? 'Fully Paid'
                    : expense.settlementStatus === 'PARTIALLY_PAID'
                    ? 'Partially Paid'
                    : 'Unpaid'}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3 rounded-xl bg-muted p-3">
                <Text className="text-sm font-semibold text-foreground">
                  Outstanding Balance
                </Text>
                <Text
                  className={`text-base font-bold shrink ${outstanding > 0 ? 'text-danger' : 'text-success'}`}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {formatCurrency(expense.outstandingAmount)}
                </Text>
              </View>

              {/* Quick CTAs if balance remains */}
              {outstanding > 0 ? (
                <View className="flex-row gap-3 pt-4">
                  {expense.vendor?.upiId ? (
                    <Button onPress={() => setShowOnline(true)} className="flex-1">
                      Pay Online
                    </Button>
                  ) : null}
                  <Button
                    variant={expense.vendor?.upiId ? 'outline' : 'default'}
                    onPress={() => setShowMarkPaidSheet(true)}
                    leftIcon={CheckCircle2}
                    className="flex-1"
                  >
                    Mark as Paid
                  </Button>
                </View>
              ) : null}
            </EnterView>

            {/* Attachments */}
            <EnterView index={2} className="rounded-2xl bg-card border border-border p-4 shadow-xs">
              <View className="flex-row items-center gap-2 mb-1">
                <Icon as={FileText} size={18} className="text-primary" />
                <Text accessibilityRole="header" className="text-base font-semibold text-foreground flex-1 min-w-0">
                  Receipts & Invoices ({expense.attachments?.length || 0})
                </Text>
              </View>

              {expense.attachments?.length ? (
                <View>
                  {expense.attachments.map((attachment: any, index: number) => (
                    <View key={attachment._id}>
                      {index > 0 ? <View className="h-px bg-border" /> : null}
                      <View className="flex-row items-center justify-between py-3">
                        <View className="flex-row items-center gap-3 flex-1 min-w-0 pe-2">
                          <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center shrink-0">
                            <Icon as={FileText} size={20} className="text-primary" />
                          </View>
                          <View className="flex-1 min-w-0">
                            <Text
                              className="text-sm font-semibold text-foreground"
                              numberOfLines={1}
                            >
                              {attachment.filename || 'Receipt or Invoice'}
                            </Text>
                            <Text className="text-micro font-bold tracking-widest text-muted-foreground uppercase">
                              {attachment.mimeType?.split('/')[1] || 'Document'}
                            </Text>
                          </View>
                        </View>

                        <Button
                          size="sm"
                          variant="outline"
                          loading={attachmentLoading === attachment._id}
                          onPress={() => downloadAttachment(attachment)}
                          leftIcon={ExternalLink}
                        >
                          Open
                        </Button>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View className="mt-2 rounded-xl bg-muted py-4 items-center">
                  <Text className="text-xs font-medium text-muted-foreground">
                    No receipts or invoices attached.
                  </Text>
                </View>
              )}
            </EnterView>

            {/* Payment History & Reconciliation */}
            <EnterView index={3} className="rounded-2xl bg-card border border-border p-4 shadow-xs">
              <View className="flex-row items-center gap-2 mb-1">
                <Icon as={CreditCard} size={18} className="text-primary" />
                <Text accessibilityRole="header" className="text-base font-semibold text-foreground flex-1 min-w-0">
                  {`Payment History (${expense.payments?.length || 0})`}
                </Text>
              </View>

              {expense.payments?.length ? (
                <View>
                  {expense.payments.map((p: any, index: number) => {
                    const isReconciled = p.verificationStatus === 'RECONCILED';
                    return (
                      <View key={p._id}>
                        {index > 0 ? <View className="h-px bg-border" /> : null}
                        <View className="gap-2 py-3">
                          <View className="flex-row items-start justify-between gap-2">
                            <View className="flex-1 min-w-0">
                              <Text className="text-base font-semibold text-foreground">
                                {formatCurrency(p.amount)}
                              </Text>
                              <Text className="text-xs font-medium text-muted-foreground mt-0.5">
                                {p.paymentMethod}
                                {p.paymentApplication && p.paymentApplication !== 'NOT_SPECIFIED'
                                  ? ` · ${p.paymentApplication}`
                                  : ''}
                                {p.fundingSource
                                  ? ` · ${String(p.fundingSource).replace(/_/g, ' ')}`
                                  : ''}
                              </Text>
                            </View>

                            <StatusBadge
                              label="Paid"
                              variant="success"
                              size="sm"
                            />
                          </View>

                          {p.transactionReference ? (
                            <Text className="text-2xs font-mono text-muted-foreground">
                              Ref: {p.transactionReference}
                            </Text>
                          ) : null}

                          <View className="flex-row items-center justify-between">
                            <Text className="text-2xs font-medium text-muted-foreground">
                              {new Date(p.paymentDate).toLocaleDateString()}
                            </Text>

                            <View className="flex-row items-center gap-1">
                              <Icon as={CheckCircle2} size={13} className="text-success" />
                              <Text className="text-2xs font-semibold text-success">
                                Completed
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View className="mt-2 rounded-xl bg-muted py-4 items-center">
                  <Text className="text-xs font-medium text-muted-foreground">
                    No payment records found.
                  </Text>
                </View>
              )}
            </EnterView>
          </ResponsiveContainer>
        </KeyboardAwareScrollView>
      ) : null}

      {/* Modal: Record Manual Payment */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={showPayment}
        animationType="slide"
        onRequestClose={() => setShowPayment(false)}
      >
        <ScreenShell
          title="Record Payment"
          subtitle={`Outstanding balance: ${formatCurrency(expense?.outstandingAmount)}`}
          iconName="CreditCard"
          showBackButton
          onBackPress={() => setShowPayment(false)}
        >
          <KeyboardAwareScrollView
            className="flex-1"
            contentContainerClassName="pb-20 pt-2"
            keyboardShouldPersistTaps="handled"
          >
            <ResponsiveContainer size="form">
            <View className="gap-4 rounded-2xl bg-card border border-border p-4 shadow-xs">
              <TextInput
                label="Payment Amount (₹)"
                required
                value={payment.amount}
                placeholder={expense?.outstandingAmount ? String(expense.outstandingAmount) : '0.00'}
                keyboardType="decimal-pad"
                onChangeText={(v) => set('amount', v)}
              />

              <DropdownSelect
                label="Payment Method"
                required
                options={methods}
                value={payment.paymentMethod}
                onValueChange={(v) => set('paymentMethod', v)}
              />

              {payment.paymentMethod === 'UPI' ? (
                <DropdownSelect
                  label="UPI Application"
                  options={apps}
                  value={payment.paymentApplication}
                  onValueChange={(v) => set('paymentApplication', v)}
                />
              ) : null}

              <DropdownSelect
                label="Funding Source"
                required
                options={funds}
                value={payment.fundingSource}
                onValueChange={(v) => set('fundingSource', v)}
              />

              <DatePicker
                label="Payment Date"
                value={payment.paymentDate}
                onChange={(v) => set('paymentDate', v)}
              />

              <TextInput
                label="Transaction Reference / UTR"
                value={payment.transactionReference}
                placeholder="e.g. UTR-429512345678"
                onChangeText={(v) => set('transactionReference', v)}
              />

              <View className="pt-2 gap-3">
                <Button size="lg" loading={saving} onPress={savePayment} className="w-full">
                  Save Payment
                </Button>
                <Button
                  variant="outline"
                  onPress={() => setShowPayment(false)}
                  className="w-full"
                >
                  Cancel
                </Button>
              </View>
            </View>
            </ResponsiveContainer>
          </KeyboardAwareScrollView>
        </ScreenShell>
      </Modal>

      {/* Modal: Pay Online via UPI */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={showOnline}
        animationType="slide"
        onRequestClose={() => setShowOnline(false)}
      >
        <ScreenShell
          title="Online UPI Payment"
          subtitle="Pay vendor directly from mobile UPI app"
          iconName="CreditCard"
          showBackButton
          onBackPress={() => setShowOnline(false)}
        >
          <KeyboardAwareScrollView
            className="flex-1"
            contentContainerClassName="pb-20 pt-2"
            keyboardShouldPersistTaps="handled"
          >
            <ResponsiveContainer size="form">
            <View className="gap-4 rounded-2xl bg-card border border-border p-4 shadow-xs">
              <View className="rounded-xl bg-muted p-3 gap-1">
                <Text className="text-sm font-semibold text-foreground">
                  Vendor: {expense?.vendor?.name || 'Not specified'}
                </Text>
                <Text className="text-xs font-mono text-muted-foreground">
                  UPI ID: {expense?.vendor?.upiId || 'Missing'}
                </Text>
                <Text className="text-sm font-semibold text-foreground mt-1">
                  Amount: {formatCurrency(payment.amount || expense?.outstandingAmount)}
                </Text>
              </View>

              <Text className="text-xs font-semibold text-foreground">
                Choose UPI Payment App
              </Text>
              <View className="gap-2">
                {UPI_APPS.map((app: any) => {
                  const isSelected = onlineApp.value === app.value;
                  return (
                    <Pressable
                      key={app.value}
                      onPress={() => setOnlineApp(app)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      className={`min-h-touch rounded-xl border p-3 flex-row items-center justify-between active:opacity-80 ${
                        isSelected
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-card'
                      }`}
                    >
                      <View className="flex-1 min-w-0">
                        <Text className="font-semibold text-foreground text-sm">
                          {app.label}
                        </Text>
                        <Text className="text-xs text-muted-foreground mt-0.5">
                          Tap to pay with this app
                        </Text>
                      </View>
                      {isSelected ? (
                        <Icon as={CheckCircle2} size={20} className="text-primary" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                label="Payment Amount (₹)"
                value={payment.amount}
                placeholder={expense?.outstandingAmount ? String(expense.outstandingAmount) : '0.00'}
                keyboardType="decimal-pad"
                onChangeText={(v) => set('amount', v)}
              />

              <View className="pt-2 gap-3">
                <Button size="lg" loading={saving} onPress={payOnline} className="w-full">
                  {`Continue to ${onlineApp.label}`}
                </Button>
                <Button
                  variant="outline"
                  onPress={() => setShowOnline(false)}
                  className="w-full"
                >
                  Cancel
                </Button>
              </View>
            </View>
            </ResponsiveContainer>
          </KeyboardAwareScrollView>
        </ScreenShell>
      </Modal>

      {/* Modal: Outcome Feedback */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={Boolean(attempt)} transparent animationType="fade" onRequestClose={() => { /* the UPI outcome must be answered; Back does not dismiss it */ }}>
        <KeyboardAvoidingContainer
          className="flex-1 justify-end"
          style={{ backgroundColor: colors.overlay }}
        >
          <View
            className="w-full self-center bg-popover px-5 pt-5 rounded-t-3xl shadow-2xl max-h-[88%]"
            style={{ maxWidth: 640, paddingBottom: Math.max(insets.bottom, 20) }}
          >
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerClassName="gap-4">
            <View className="gap-1">
              <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
                Verify UPI Payment Outcome
              </Text>
              <Text className="text-xs font-medium text-muted-foreground">
                External UPI apps do not automatically return execution confirmation to NAHOM.
              </Text>
            </View>

            {returnedResponse ? (
              <View className="rounded-2xl bg-warning-soft p-3">
                <Text className="text-xs text-foreground font-medium">
                  UPI status: {returnedResponse.status}. Suggested: {suggestedOutcome || 'UNKNOWN'}
                </Text>
              </View>
            ) : null}

            <TextInput
              label="Bank / UPI Reference (Optional)"
              value={outcomeRef}
              placeholder="e.g. 429512345678"
              onChangeText={setOutcomeRef}
            />

            <View className="gap-3 pt-1">
              <Button loading={outcomeSaving} onPress={() => saveOutcome('COMPLETED')}>
                Payment Succeeded
              </Button>
              <Button
                variant="destructive-outline"
                disabled={outcomeSaving}
                onPress={() => saveOutcome('NOT_COMPLETED')}
              >
                Payment Failed / Cancelled
              </Button>
              <Button
                variant="outline"
                disabled={outcomeSaving}
                onPress={() => saveOutcome('UNKNOWN')}
              >
                Status Unknown (Verify Later)
              </Button>
            </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingContainer>
      </Modal>

      {/* Modern Standardized Mark Expense Paid Sheet */}
      <MarkExpensePaidSheet
        visible={showMarkPaidSheet}
        onClose={() => setShowMarkPaidSheet(false)}
        expense={expense}
        onSuccess={load}
      />
    </ScreenShell>
  );
}
