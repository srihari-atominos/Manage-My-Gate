import React, { useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useRouter } from '@/src/utils/safeRouter';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { parseSharedPaymentText } from './personalExpense.utils';

/**
 * Receives images/PDFs (and payment text messages) shared from other apps (for example a GPay payment screenshot) and opens
 * Expense Manager > Add Expense with the file attached. Android and iOS (iOS uses a Share Extension); needs a native build
 * (not Expo Go), so the native module is loaded defensively and the handler becomes a no-op
 * wherever it is missing.
 */
let useShareIntentHook: ((opts?: any) => any) | null = null;
try {
  if ((Platform.OS === 'android' || Platform.OS === 'ios') && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    useShareIntentHook = require('expo-share-intent').useShareIntent;
  }
} catch {
  useShareIntentHook = null;
}

const toFileUri = (path: string) => (path.startsWith('/') ? `file://${path}` : path);

function ShareIntentListener({ useHook }: { useHook: (opts?: any) => any }) {
  const router = useRouter();
  const { isAuthenticated, isInitialized, user } = useAuth();
  const { hasShareIntent, shareIntent, resetShareIntent } = useHook();

  useEffect(() => {
    if (!hasShareIntent || !isInitialized) return;
    const file = shareIntent?.files?.[0];
    const sharedText = !file ? String(shareIntent?.text || '') : '';
    const parsed = sharedText ? parseSharedPaymentText(sharedText) : null;
    if (!file && !parsed) {
      resetShareIntent(); // nothing usable (e.g. text with no amount)
      return;
    }
    if (!isAuthenticated) return; // keep it until the person has signed in

    resetShareIntent();
    if (!isFeatureAllowedForUser({ id: 'personal_expense_manager' }, user as any)) {
      Alert.alert('Expense Manager unavailable', 'Expense Manager is not enabled for your account.');
      return;
    }
    if (!file && parsed) {
      router.push({
        pathname: '/(resident)/expense-manager/add-expense',
        params: { amount: parsed.amount, merchant: parsed.merchant, notes: parsed.notes, paid: '1' },
      } as any);
      return;
    }
    if (!file) return;
    router.push({
      pathname: '/(resident)/expense-manager/add-expense',
      params: {
        sharedUri: toFileUri(file.path),
        sharedName: file.fileName || 'shared-receipt',
        sharedType: file.mimeType || 'image/jpeg',
        paid: '1',
      },
    } as any);
  }, [hasShareIntent, shareIntent, isAuthenticated, isInitialized, user, router, resetShareIntent]);

  return null;
}

export function ShareIntentHandler() {
  if (!useShareIntentHook) return null;
  return <ShareIntentListener useHook={useShareIntentHook} />;
}

export default ShareIntentHandler;
