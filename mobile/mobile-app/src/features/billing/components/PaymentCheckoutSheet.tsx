import React, { useState, useEffect, useMemo } from 'react';
import { View, Alert, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Wallet, CreditCard, AlertCircle, ChevronRight, Check, Landmark } from 'lucide-react-native';
import { useBilling } from '../hooks/useBilling';
import { useMobilePayment, PaymentMethod } from '../hooks/useMobilePayment';
import { Invoice } from '../types';
import { RazorpayCheckoutModal, RazorpayCheckoutOptions } from './RazorpayCheckoutModal';
import {
  createOperationId,
  buildInvoiceWalletKey,
  buildInvoiceOrderKey,
  buildInvoiceVerifyKey,
} from '@/src/utils/idempotency';
import { useTranslation } from '@/src/utils/i18n';

export interface PaymentCheckoutSheetProps {
  visible: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onOpenOfflineSheet?: (invoice: Invoice, amountToPay: number) => void;
  onPaymentSuccess?: (result: any, amountPaid?: number, paymentMethod?: string) => void;
}

export function PaymentCheckoutSheet({
  visible,
  onClose,
  invoice,
  onOpenOfflineSheet,
  onPaymentSuccess,
}: PaymentCheckoutSheetProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { walletBalance, loadResidentDues } = useBilling();
  const walletState = useSelector((state: RootState) => state.wallet);
  const isGatewayConfigured = walletState?.isPaymentGatewayConfigured === true;
  const {
    paymentState,
    isGlobalSettling,
    processWalletPayment,
    initiateRazorpayPayment,
    confirmRazorpayPayment,
    resetPaymentState,
  } = useMobilePayment();

  // Selection states
  const [paymentMode, setPaymentMode] = useState<'FULL' | 'CUSTOM'>('FULL');
  const [customAmountStr, setCustomAmountStr] = useState<string>('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('WALLET');
  const [showWalletConfirmModal, setShowWalletConfirmModal] = useState<boolean>(false);
  const [razorpayOptions, setRazorpayOptions] = useState<RazorpayCheckoutOptions | null>(null);

  // Derived figures
  const totalDue = invoice?.totalDue ?? invoice?.amount ?? 0;
  const paidAmount = invoice?.paidAmount ?? 0;
  const remainingDue = (invoice as any)?.outstandingAmount !== undefined
    ? (invoice as any).outstandingAmount
    : Math.max(0, totalDue - paidAmount);

  // Parse amount to pay
  const amountToPay = useMemo(() => {
    if (paymentMode === 'FULL') return remainingDue;
    const parsed = parseFloat(customAmountStr);
    return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  }, [paymentMode, customAmountStr, remainingDue]);

  const remainingAfterPayment = Math.max(0, remainingDue - amountToPay);
  const isWalletInsufficient = selectedMethod === 'WALLET' && walletBalance < amountToPay;
  const isAmountTooHigh = amountToPay > remainingDue;
  const isAmountInvalid = amountToPay <= 0 || isAmountTooHigh;

  // Invoice eligibility
  const status = invoice?.status || 'UNPAID';
  const isPaid = status === 'PAID';
  const isPendingVerification = status === 'VERIFICATION_PENDING';
  const isCancelled = status === 'CANCELLED';
  const isPaymentDisabled = isPaid || isPendingVerification || isCancelled || remainingDue <= 0;

  // Deterministic operation ID for the checkout session (preserved across retries)
  const operationIdRef = React.useRef<string>(createOperationId());
  const isSubmittingRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (visible) {
      operationIdRef.current = createOperationId();
      resetPaymentState();
      setPaymentMode('FULL');
      setCustomAmountStr('');
      const defaultMethod = walletBalance >= remainingDue
        ? 'WALLET'
        : (isGatewayConfigured ? 'RAZORPAY' : 'OFFLINE');
      setSelectedMethod(defaultMethod);
      setShowWalletConfirmModal(false);
    }
  }, [visible, invoice, walletBalance, remainingDue, isGatewayConfigured, resetPaymentState]);

  if (!invoice) return null;

  const invNo = invoice.invoiceNumber || invoice._id || '—';

  // --- Handlers ---

  const handleOpenWalletRecharge = () => {
    onClose();
    router.navigate('/(resident)/billing/wallet' as any);
  };

  const handleInitiatePayment = () => {
    if (isPaymentDisabled || isAmountInvalid || isSubmittingRef.current || isGlobalSettling) return;

    if (selectedMethod === 'OFFLINE') {
      onClose();
      if (onOpenOfflineSheet && invoice) {
        onOpenOfflineSheet(invoice, amountToPay);
      }
      return;
    }

    if (selectedMethod === 'WALLET') {
      if (isWalletInsufficient) {
        Alert.alert('Insufficient Wallet Balance', `Insufficient wallet balance. Please recharge your wallet or choose Razorpay.`);
        return;
      }
      setShowWalletConfirmModal(true);
    } else if (selectedMethod === 'RAZORPAY') {
      if (!isGatewayConfigured) {
        Alert.alert(
          'Online Gateway Not Configured',
          'Razorpay online payment has not been configured for your community by the administrator. Please choose an Offline Payment Request or pay via Digital Wallet.'
        );
        return;
      }
      handleProcessRazorpay();
    }
  };

  const handleConfirmWalletPayment = async () => {
    if (!invoice._id || amountToPay <= 0 || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const idempotencyKey = buildInvoiceWalletKey(invoice._id, amountToPay, operationIdRef.current);
      const result = await processWalletPayment(invoice._id, amountToPay, idempotencyKey, operationIdRef.current);
      setShowWalletConfirmModal(false);
      await loadResidentDues();

      // Server invoice is strictly authoritative
      const serverInvoice = result?.invoice || result?.data?.invoice || result?.data || result;
      const authoritativeStatus = serverInvoice?.status || 'PAID';
      const authoritativePaid = serverInvoice?.paidAmount ?? (invoice.paidAmount || 0);
      const authoritativeOutstanding = serverInvoice?.outstandingAmount ?? 0;
      const rawTotal = serverInvoice?.totalDue ?? serverInvoice?.totalAmount ?? invoice.totalDue ?? totalDue;

      const updatedReceiptData = {
        ...invoice,
        ...serverInvoice,
        _id: invoice._id,
        invoiceNumber: serverInvoice?.invoiceNumber || invoice.invoiceNumber || invoice._id,
        unitNumber: serverInvoice?.unitNumber || invoice.unitNumber,
        assessmentName: serverInvoice?.assessmentName || serverInvoice?.snapshot?.assessmentName || (invoice as any).assessmentName,
        totalDue: rawTotal,
        totalAmount: rawTotal,
        paidAmount: authoritativePaid,
        amountPaid: amountToPay,
        outstandingAmount: authoritativeOutstanding,
        remainingDue: authoritativeOutstanding,
        status: authoritativeStatus as any,
        paymentStatus: (serverInvoice?.paymentStatus || authoritativeStatus) as any,
        paymentMethod: 'Digital Wallet',
      };
      if (onPaymentSuccess) {
        onPaymentSuccess(updatedReceiptData, amountToPay, 'Digital Wallet');
      } else {
        router.navigate(`/(resident)/billing/invoice/${invoice._id}` as any);
        Alert.alert('Payment Successful!', `Settled ₹${amountToPay.toLocaleString('en-IN')} via Digital Wallet for Invoice #${invNo}.`);
      }
      onClose();
    } catch (err: any) {
      setShowWalletConfirmModal(false);
      Alert.alert('Wallet Payment Failed', err.message || 'Transaction could not be completed.');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleProcessRazorpay = async () => {
    if (!invoice._id || amountToPay <= 0 || isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    try {
      const idempotencyKey = buildInvoiceOrderKey(invoice._id, amountToPay, operationIdRef.current);
      const orderData = await initiateRazorpayPayment(invoice._id, amountToPay, idempotencyKey, operationIdRef.current);
      
      const keyId = orderData?.razorpayKeyId || process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '';
      const orderId = orderData?.orderId || orderData?.id || '';
      const paymentId = orderData?.paymentId || '';

      setRazorpayOptions({
        razorpayKeyId: keyId,
        orderId,
        paymentId,
        amount: amountToPay,
        currency: orderData?.currency || 'INR',
        description: `Settlement for Invoice #${invNo}`,
        customerName: (invoice as any)?.targetUser || 'Resident',
      });
    } catch (err: any) {
      Alert.alert('Payment Failed', err.message || 'Razorpay order creation failed.');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleRazorpaySuccess = async (payload: any) => {
    setRazorpayOptions(null);
    try {
      const paymentId = payload?.paymentId || razorpayOptions?.paymentId;
      const orderId = payload?.orderId || razorpayOptions?.orderId;
      const idempotencyKey = paymentId && orderId ? buildInvoiceVerifyKey(paymentId, orderId) : undefined;
      const verifyResult = await confirmRazorpayPayment(payload, idempotencyKey, {
        invoiceId: invoice._id,
        amount: amountToPay,
        operationId: operationIdRef.current,
      });

      // Handle ambiguous verification (network timeout or offline state during verification)
      if (verifyResult?.isChecking || verifyResult?.status === 'CHECKING') {
        onClose();
        router.navigate(
          `/(resident)/billing/payment-result?invoiceId=${invoice._id}&status=CHECKING&paymentMethod=Razorpay Online&amount=${amountToPay}` as any
        );
        return;
      }

      await loadResidentDues();

      // Server invoice is strictly authoritative
      const serverInvoice = verifyResult?.invoice || verifyResult?.data?.invoice || verifyResult?.data || verifyResult;
      const authoritativeStatus = serverInvoice?.status || 'PAID';
      const authoritativePaid = serverInvoice?.paidAmount ?? (invoice.paidAmount || 0);
      const authoritativeOutstanding = serverInvoice?.outstandingAmount ?? 0;
      const rawTotal = serverInvoice?.totalDue ?? serverInvoice?.totalAmount ?? invoice.totalDue ?? totalDue;

      const updatedReceiptData = {
        ...invoice,
        ...serverInvoice,
        _id: invoice._id,
        invoiceNumber: serverInvoice?.invoiceNumber || invoice.invoiceNumber || invoice._id,
        unitNumber: serverInvoice?.unitNumber || invoice.unitNumber,
        assessmentName: serverInvoice?.assessmentName || serverInvoice?.snapshot?.assessmentName || (invoice as any).assessmentName,
        totalDue: rawTotal,
        totalAmount: rawTotal,
        paidAmount: authoritativePaid,
        amountPaid: amountToPay,
        outstandingAmount: authoritativeOutstanding,
        remainingDue: authoritativeOutstanding,
        status: authoritativeStatus as any,
        paymentStatus: (serverInvoice?.paymentStatus || authoritativeStatus) as any,
        paymentMethod: 'Online Payment',
      };
      if (onPaymentSuccess) {
        onPaymentSuccess(updatedReceiptData, amountToPay, 'Online Payment');
      } else {
        router.navigate(`/(resident)/billing/invoice/${invoice._id}` as any);
        Alert.alert('Razorpay Payment Confirmed!', `Verified & settled ₹${amountToPay.toLocaleString('en-IN')} for Invoice #${invNo}.`);
      }
      onClose();
    } catch (err: any) {
      Alert.alert('Signature Verification Failed', err.message || 'Payment signature could not be verified by backend.');
    }
  };

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose} title={`Payment Checkout • #${invNo}`}>
        <View className="py-2 pb-2">

          {/* Payment Disabled Alert */}
          {isPaymentDisabled ? (
            <View className="mb-4 flex-row items-center gap-2.5 rounded-xl border border-warning/20 bg-warning-soft p-3">
              <Icon as={AlertCircle} size={16} className="text-warning" />
              <Text className="flex-1 text-xs font-medium text-foreground">
                {isPaid ? 'This invoice has already been fully settled.' :
                 isPendingVerification ? 'Offline payment submitted and pending admin verification.' :
                 'Invoice is cancelled and cannot accept payments.'}
              </Text>
            </View>
          ) : null}

          {/* Payment Error Banner */}
          {paymentState.error ? (
            <View className="mb-4">
              <ErrorBanner message={paymentState.error} onDismiss={() => resetPaymentState()} />
            </View>
          ) : null}

          {/* Section 1: Payment Amount Selection */}
          <View className="mb-6 gap-2.5">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              1. Select Payment Amount
            </Text>

            {/* Full Amount Option */}
            <Pressable
              onPress={() => setPaymentMode('FULL')}
              accessibilityRole="radio"
              accessibilityState={{ selected: paymentMode === 'FULL' }}
              className={`min-h-touch flex-row items-center justify-between rounded-xl border p-4 active:opacity-80 ${
                paymentMode === 'FULL'
                  ? 'border-foreground bg-muted'
                  : 'border-border bg-card'
              }`}
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  paymentMode === 'FULL' ? 'border-primary bg-primary' : 'border-input'
                }`}>
                  {paymentMode === 'FULL' ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
                </View>
                <View className="flex-1 min-w-0">
                  <Text numberOfLines={1} className="text-sm font-semibold text-foreground">{t('pay_full_remaining_amount', 'Pay Full Remaining Amount')}</Text>
                  <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">{t('settle_total_outstanding_balance', 'Settle total outstanding invoice balance')}</Text>
                </View>
              </View>

              <Text className="ms-2 shrink-0 text-base font-semibold text-foreground">
                ₹{remainingDue.toLocaleString('en-IN')}
              </Text>
            </Pressable>

            {/* Custom Partial Amount Option */}
            <Pressable
              onPress={() => setPaymentMode('CUSTOM')}
              accessibilityRole="radio"
              accessibilityState={{ selected: paymentMode === 'CUSTOM' }}
              className={`min-h-touch justify-center rounded-xl border p-4 active:opacity-80 ${
                paymentMode === 'CUSTOM'
                  ? 'border-foreground bg-muted'
                  : 'border-border bg-card'
              }`}
            >
              <View className="flex-row items-center gap-3">
                <View className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  paymentMode === 'CUSTOM' ? 'border-primary bg-primary' : 'border-input'
                }`}>
                  {paymentMode === 'CUSTOM' ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
                </View>
                <Text numberOfLines={1} className="min-w-0 flex-1 text-sm font-semibold text-foreground">{t('pay_custom_partial_amount', 'Pay Custom Partial Amount')}</Text>
              </View>

              {paymentMode === 'CUSTOM' ? (
                <View className="mt-3 ps-8">
                  <TextInput
                    label={t('custom_settlement_amount', 'Custom Settlement Amount (₹)')}
                    value={customAmountStr}
                    onChangeText={setCustomAmountStr}
                    placeholder={`Enter amount (Max ₹${remainingDue})`}
                    keyboardType="numeric"
                    inputClassName="font-bold text-base"
                    error={isAmountTooHigh ? `Amount cannot exceed remaining due of ₹${remainingDue.toLocaleString('en-IN')}` : undefined}
                  />
                </View>
              ) : null}
            </Pressable>

            {/* Amount Breakdown Preview */}
            <View className="flex-row items-end justify-between gap-3 rounded-2xl bg-muted p-4">
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">{t('amount_being_paid_now', 'Amount Being Paid Now')}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} className="mt-0.5 text-2xl font-extrabold tracking-tight text-foreground">₹{amountToPay.toLocaleString('en-IN')}</Text>
              </View>
              <View className="shrink-0 items-end">
                <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">{t('remaining_after_payment', 'Remaining After Payment')}</Text>
                <Text numberOfLines={1} className="mt-0.5 text-base font-semibold text-foreground">₹{remainingAfterPayment.toLocaleString('en-IN')}</Text>
              </View>
            </View>
          </View>

          {/* Section 2: Payment Method Selection */}
          <View className="mb-6 gap-2.5">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              {t('select_payment_method', '2. Select Payment Method')}
            </Text>

            {/* Digital Wallet Option */}
            <Pressable
              onPress={() => setSelectedMethod('WALLET')}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedMethod === 'WALLET' }}
              className={`min-h-touch flex-row items-center justify-between gap-2 rounded-xl border p-4 active:opacity-80 ${
                selectedMethod === 'WALLET' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-soft">
                  <Icon as={Wallet} size={20} className="text-success" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text numberOfLines={1} className="text-sm font-semibold text-foreground">{t('digital_wallet', 'Digital Wallet')}</Text>
                  <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">
                    {t('available_wallet_balance', 'Available Balance')}: ₹{walletBalance.toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              {isWalletInsufficient ? (
                <View className="shrink-0 rounded-md bg-danger-soft px-2.5 py-1">
                  <Text className="text-2xs font-semibold text-danger">{t('insufficient', 'Insufficient')}</Text>
                </View>
              ) : (
                <View className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  selectedMethod === 'WALLET' ? 'border-primary bg-primary' : 'border-input'
                }`}>
                  {selectedMethod === 'WALLET' ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
                </View>
              )}
            </Pressable>

            {/* Razorpay Online Option */}
            <Pressable
              onPress={() => {
                if (!isGatewayConfigured) {
                  Alert.alert(
                    t('online_gateway_not_configured', 'Online Gateway Not Configured'),
                    t('razorpay_online_payment_has_not_been_configur', 'Razorpay online payment has not been configured for your community by the administrator. Please pay using an Offline Payment Request or Digital Wallet.')
                  );
                  return;
                }
                setSelectedMethod('RAZORPAY');
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedMethod === 'RAZORPAY', disabled: !isGatewayConfigured }}
              className={`min-h-touch flex-row items-center justify-between gap-2 rounded-xl border p-4 active:opacity-80 ${
                !isGatewayConfigured
                  ? 'border-border/60 bg-muted'
                  : selectedMethod === 'RAZORPAY'
                  ? 'border-foreground bg-muted'
                  : 'border-border bg-card'
              }`}
            >
              <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                <View className={`h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isGatewayConfigured ? 'bg-primary/10' : 'bg-muted'}`}>
                  <Icon as={CreditCard} size={20} className={isGatewayConfigured ? 'text-primary' : 'text-muted-foreground'} />
                </View>
                <View className="flex-1 min-w-0">
                  <View className="flex-row items-center gap-2">
                    <Text numberOfLines={1} className={`shrink text-sm font-semibold ${isGatewayConfigured ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {t('razorpay_online', 'Razorpay Online')}
                    </Text>
                    {!isGatewayConfigured ? (
                      <View className="shrink-0 rounded-md bg-warning-soft px-2 py-0.5">
                        <Text className="text-2xs font-semibold text-warning">{t('not_configured', 'Not Configured')}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">
                    {isGatewayConfigured ? t('upi_card_netbanking', 'UPI, Credit/Debit Card, NetBanking') : t('disabled_by_administrator', 'Disabled by community administrator')}
                  </Text>
                </View>
              </View>

              {isGatewayConfigured ? (
                <View className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  selectedMethod === 'RAZORPAY' ? 'border-primary bg-primary' : 'border-input'
                }`}>
                  {selectedMethod === 'RAZORPAY' ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
                </View>
              ) : null}
            </Pressable>

            {/* Offline Payment Request Option */}
            <Pressable
              onPress={() => setSelectedMethod('OFFLINE')}
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedMethod === 'OFFLINE' }}
              className={`min-h-touch flex-row items-center justify-between gap-2 rounded-xl border p-4 active:opacity-80 ${
                selectedMethod === 'OFFLINE' ? 'border-foreground bg-muted' : 'border-border bg-card'
              }`}
            >
              <View className="me-2 min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft">
                  <Icon as={Landmark} size={20} className="text-warning" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text numberOfLines={1} className="text-sm font-semibold text-foreground">{t('offline_payment_request', 'Offline Payment Request')}</Text>
                  <Text numberOfLines={1} className="text-xs font-medium text-muted-foreground">{t('offline_payment_methods_sub', 'Bank Transfer (NEFT/IMPS), UPI, Cheque, Cash')}</Text>
                </View>
              </View>

              <View className={`h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                selectedMethod === 'OFFLINE' ? 'border-primary bg-primary' : 'border-input'
              }`}>
                {selectedMethod === 'OFFLINE' ? <Icon as={Check} size={12} className="text-primary-foreground" /> : null}
              </View>
            </Pressable>
          </View>

          {/* Primary Action Button */}
          <Button
            variant="default"
            size="lg"
            className="w-full flex-row items-center justify-center mt-2"
            disabled={isPaymentDisabled || isAmountInvalid || (selectedMethod === 'WALLET' && isWalletInsufficient) || isGlobalSettling || paymentState.isProcessing}
            loading={isGlobalSettling || paymentState.isProcessing}
            onPress={handleInitiatePayment}
            accessibilityRole="button"
            accessibilityLabel={`Confirm and Pay ₹${amountToPay.toLocaleString('en-IN')}`}
          >
            <Text className="me-1 shrink text-base font-bold text-primary-foreground" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {selectedMethod === 'WALLET'
                ? `Pay ₹${amountToPay.toLocaleString('en-IN')} via Wallet`
                : selectedMethod === 'OFFLINE'
                ? `Proceed with Offline Payment (₹${amountToPay.toLocaleString('en-IN')})`
                : `Proceed to Razorpay (₹${amountToPay.toLocaleString('en-IN')})`}
            </Text>
            <Icon as={ChevronRight} size={18} className="text-primary-foreground" />
          </Button>

        </View>
      </BottomSheet>

      {/* Wallet Deduction Confirmation Modal */}
      <ConfirmationModal
        visible={showWalletConfirmModal}
        title="Confirm Wallet Payment"
        message={`Are you sure you want to deduct ₹${amountToPay.toLocaleString('en-IN')} from your Digital Wallet to settle Invoice #${invNo}? Your remaining wallet balance will become ₹${(walletBalance - amountToPay).toLocaleString('en-IN')}.`}
        confirmLabel="Confirm & Pay"
        cancelLabel="Cancel"
        variant="info"
        loading={isGlobalSettling || paymentState.isProcessing}
        onConfirm={handleConfirmWalletPayment}
        onCancel={() => setShowWalletConfirmModal(false)}
      />

      {/* Razorpay WebView Checkout Modal */}
      <RazorpayCheckoutModal
        visible={!!razorpayOptions}
        options={razorpayOptions}
        onSuccess={handleRazorpaySuccess}
        onDismiss={(reason) => {
          setRazorpayOptions(null);
          Alert.alert('Payment Cancelled', reason || 'Payment was cancelled by user.');
        }}
        onError={(err) => {
          setRazorpayOptions(null);
          Alert.alert('Payment Error', err.description || 'Razorpay checkout encountered an error.');
        }}
      />
    </>
  );
}

export default PaymentCheckoutSheet;

