import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, View } from 'react-native';
import { Smartphone } from 'lucide-react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { TextInput } from '@/components/forms/TextInput';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { createOperationId } from '@/src/utils/idempotency';
import {
  buildGenericUpiUri,
  buildIosAppUri,
  getUpiAppChoices,
  launchUpi,
  parseUpiReturnResponse,
  validateUpiId,
  type UpiAppChoice,
} from '@/src/features/billing/services/upiService';

const noAutofill = { autoComplete: 'off', autoCorrect: false, autoCapitalize: 'none', importantForAutofill: 'no' } as const;

/**
 * Expense Manager > Pay. Pick a UPI app (GPay, PhonePe, Paytm...), pay inside it, then come back to
 * Add Expense with the payment pre-filled and a prompt to attach the payment screenshot.
 */
export function PayExpenseScreen() {
  const router = useRouter();
  const [payee, setPayee] = useState('');
  const [vpa, setVpa] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [apps, setApps] = useState<UpiAppChoice[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const operationId = useRef(createOperationId());

  useEffect(() => {
    let active = true;
    void getUpiAppChoices()
      .then((list) => active && setApps(list))
      .finally(() => active && setLoadingApps(false));
    return () => {
      active = false;
    };
  }, []);

  const goToAddExpense = () => {
    router.replace({
      pathname: '/(resident)/expense-manager/add-expense',
      params: { amount, merchant: payee.trim() || vpa.trim(), notes: note.trim(), paid: '1' },
    } as any);
  };

  const pay = async (app?: UpiAppChoice) => {
    setError(null);
    const value = Number(amount);
    if (!vpa.trim() || !validateUpiId(vpa)) return setError('Enter a valid UPI ID, for example name@okhdfcbank.');
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');

    setBusyKey(app?.key || 'any');
    try {
      const uri = buildGenericUpiUri({
        vpa: vpa.trim(),
        name: payee.trim() || undefined,
        amount: value,
        note: note.trim() || 'Expense payment',
      });
      if (app?.iosApp) {
        const { Linking } = await import('react-native');
        await Linking.openURL(buildIosAppUri(app.iosApp, uri));
        return goToAddExpense();
      }
      const result = await launchUpi(uri, 'upi', operationId.current, app?.packageName);
      const parsed = parseUpiReturnResponse((result as any)?.raw);
      if (parsed && (parsed.status === 'FAILED' || parsed.status === 'CANCELLED')) {
        return setError(parsed.status === 'CANCELLED' ? 'Payment was cancelled.' : 'Payment failed. Nothing was saved.');
      }
      goToAddExpense();
    } catch (e: any) {
      setError(e?.message || 'Could not open the payment app.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <ScreenShell title="Pay" subtitle="Pay with any UPI app" iconName="Wallet" onBackPress={undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}>
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        <TextInput label="Payee name (optional)" value={payee} onChangeText={setPayee} placeholder="e.g. Ravi Stores" {...noAutofill} />
        <TextInput
          label="UPI ID *"
          value={vpa}
          onChangeText={setVpa}
          placeholder="name@bank"
          keyboardType="email-address"
          {...noAutofill}
        />
        <TextInput
          label="Amount (INR) *"
          value={amount}
          onChangeText={(v: string) => setAmount(v.replace(/[^0-9.]/g, ''))}
          placeholder="0.00"
          keyboardType="decimal-pad"
          {...noAutofill}
        />
        <TextInput label="Note (optional)" value={note} onChangeText={setNote} placeholder="What is this payment for?" {...noAutofill} />

        <Text className="mt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Pay with</Text>

        {loadingApps ? (
          <ActivityIndicator />
        ) : apps.length > 0 ? (
          <View className="flex-row flex-wrap gap-3">
            {apps.map((app) => (
              <Pressable
                key={app.key}
                accessibilityRole="button"
                accessibilityLabel={`Pay with ${app.label}`}
                disabled={busyKey !== null}
                onPress={() => pay(app)}
                className="w-24 items-center gap-2 rounded-2xl border border-border/60 bg-card p-3 active:opacity-70"
              >
                {busyKey === app.key ? (
                  <ActivityIndicator />
                ) : app.icon ? (
                  <Image source={{ uri: app.icon }} style={{ width: 44, height: 44, borderRadius: 10 }} />
                ) : (
                  <Smartphone size={32} />
                )}
                <Text className="text-center text-2xs font-semibold text-foreground" numberOfLines={2}>
                  {app.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View className="gap-2">
            <Button onPress={() => pay()} loading={busyKey === 'any'}>
              <Text className="text-sm font-bold text-primary-foreground">
                {Platform.OS === 'web' ? 'Open payments' : 'Choose a payment app'}
              </Text>
            </Button>
            <Text className="text-2xs text-muted-foreground">
              {Platform.OS === 'web'
                ? 'UPI apps open on your phone. Pay there, then add the screenshot as a receipt.'
                : 'Your phone will list the UPI apps you have installed.'}
            </Text>
          </View>
        )}

        <Button variant="outline" onPress={goToAddExpense}>
          <Text className="text-xs font-semibold text-foreground">I already paid, add the screenshot</Text>
        </Button>
      </ScrollView>
    </ScreenShell>
  );
}

export default PayExpenseScreen;
