import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { pickReceipt } from '@/src/utils/receiptPicker';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/common/Button';
import { Card, CardContent, CardHeader } from '@/components/common/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { TextInput } from '@/components/forms/TextInput';
import Animated from 'react-native-reanimated';
import { EnterView, PressableScale, enter, useTheme } from '@/lib/theme';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  PieChart,
  Plus,
  ReceiptText,
  Sparkles,
  Wallet,
  Tag,
  Target,
  Trash2,
  UploadCloud,
  WalletCards,
} from 'lucide-react-native';
import type {
  Dashboard,
  PersonalExpenseCategory,
  PersonalExpenseTransaction,
  TransactionInput,
  TransactionType,
} from '../types';
import service, { type ReceiptUpload } from '../personalExpenseService';
import {
  formatINR,
  localDate,
  localPeriod,
  rupeesToNumber,
  shiftPeriod,
  validateTransaction,
} from '../personalExpense.utils';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const PAYMENT_METHODS = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'WALLET', 'OTHER'] as const;
const CATEGORY_COLORS = ['#C2410C', '#2563EB', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

const formatCompactAmount = (amount: number) => formatINR(amount).replace('.00', '');

/**
 * Period selector header with Previous / Next navigation
 */
const MonthSelector = ({
  period,
  setPeriod,
}: {
  period: string;
  setPeriod: (v: string) => void;
}) => (
  <View className="mb-4 flex-row items-center justify-between rounded-full bg-card p-1 shadow-xs">
    <Pressable
      onPress={() => setPeriod(shiftPeriod(period, -1))}
      className="min-h-touch flex-row items-center gap-1 rounded-full bg-secondary px-4 active:opacity-75"
      accessibilityRole="button"
      accessibilityLabel="Previous month">
      <Icon as={ChevronLeft} size={16} className="text-secondary-foreground" />
      <Text className="font-bold text-xs text-secondary-foreground">Previous</Text>
    </Pressable>

    <View className="flex-row items-center gap-2 px-2">
      <Icon as={Calendar} size={16} className="text-primary" />
      <Text className="font-bold text-sm text-foreground">{period}</Text>
    </View>

    <Pressable
      onPress={() => setPeriod(shiftPeriod(period, 1))}
      className="min-h-touch flex-row items-center gap-1 rounded-full bg-secondary px-4 active:opacity-75"
      accessibilityRole="button"
      accessibilityLabel="Next month">
      <Text className="font-bold text-xs text-secondary-foreground">Next</Text>
      <Icon as={ChevronRight} size={16} className="text-secondary-foreground" />
    </Pressable>
  </View>
);

/**
 * Clean transaction list row
 */
const TransactionRow = ({
  item,
  onPress,
}: {
  item: PersonalExpenseTransaction;
  onPress: () => void;
}) => {
  const isIncome = item.type === 'INCOME';
  return (
    <PressableScale
      onPress={onPress}
      className="mb-3"
      accessibilityRole="button"
      accessibilityLabel={`${item.categoryName}, ${item.amountMinor / 100} rupees`}>
      <View className="flex-row items-center justify-between rounded-2xl bg-card border border-border p-4 shadow-xs">
        <View className="flex-1 min-w-0 flex-row items-center gap-3 pe-2">
          <View
            className={`h-11 w-11 items-center justify-center rounded-full shrink-0 ${
              isIncome ? 'bg-success-soft' : 'bg-danger-soft'
            }`}>
            {isIncome ? (
              <Icon as={ArrowUpRight} size={20} className="text-success" />
            ) : (
              <Icon as={ArrowDownLeft} size={20} className="text-danger" />
            )}
          </View>

          <View className="flex-1 min-w-0">
            <Text className="font-bold text-sm text-foreground" numberOfLines={1}>
              {item.categoryName}
            </Text>
            <Text className="mt-0.5 text-xs text-muted-foreground" numberOfLines={2}>
              {item.transactionDate} • {item.paymentMethod.replace('_', ' ')}
              {item.merchantOrSource ? ` • ${item.merchantOrSource}` : ''}
            </Text>
          </View>
        </View>

        <View className="items-end shrink-0">
          <Text
            className={`font-semibold text-sm ${
              isIncome
                ? 'text-success'
                : 'text-danger'
            }`}>
            {isIncome ? '+' : '-'}
            {formatINR(item.amountMinor)}
          </Text>
          {item.paymentSettlement === 'UNPAID' && (
            <View className="mt-1">
              <StatusBadge label="Unpaid" variant="warning" size="sm" />
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
};

const QUICK_ACTION_TONES = {
  danger: { well: 'bg-danger-soft', icon: 'text-danger' },
  success: { well: 'bg-success-soft', icon: 'text-success' },
  info: { well: 'bg-info-soft', icon: 'text-info' },
  primary: { well: 'bg-primary/10', icon: 'text-primary' },
} as const;

/**
 * Action shortcut tile: icon circle with a label, no card
 */
const QuickActionTile = ({
  icon: TileIcon,
  label,
  tone,
  index,
  onPress,
}: {
  icon: any;
  label: string;
  tone: keyof typeof QUICK_ACTION_TONES;
  index: number;
  onPress: () => void;
}) => (
  <Animated.View entering={enter.pop(index)} className="flex-1">
    <PressableScale
      onPress={onPress}
      scaleTo={0.9}
      className="items-center py-1"
      accessibilityRole="button"
      accessibilityLabel={label}>
      <View
        className={`mb-2 h-14 w-14 items-center justify-center rounded-full ${QUICK_ACTION_TONES[tone].well}`}>
        <Icon as={TileIcon as any} size={24} className={QUICK_ACTION_TONES[tone].icon} strokeWidth={2.2} />
      </View>
      <Text className="text-center font-semibold text-xs text-foreground" numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  </Animated.View>
);

// ─────────────────────────────────────────────────────────────────────────────
// 1. Personal Expense Dashboard Screen
// ─────────────────────────────────────────────────────────────────────────────
export function PersonalExpenseDashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [period, setPeriod] = useState(localPeriod());
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await service.dashboard(period));
    } catch (e: any) {
      setError(e?.message || 'Unable to load expense manager.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categories = data?.categoryBreakdown.slice(0, 4) || [];
  const largest = categories[0]?.amountMinor || 0;
  const budget = data?.budgets.find((x) => !x.categoryId);
  const progress = budget
    ? Math.min(100, Math.round((data!.expenseMinor / budget.amountMinor) * 100))
    : 0;

  return (
    <ScreenShell
      title="Expense Manager"
      subtitle="Personal cashflow, budgets & receipts"
      iconName="WalletCards"
      showBackButton
      headerRight={
        <HeaderActionButton
          icon={Tag}
          label="Categories"
          onPress={() => router.push('/(resident)/expense-manager/categories' as any)}
          accessibilityLabel="Manage Categories"
        />
      }>
      <KeyboardAwareScrollView {...screenScrollProps}
        className="px-4"
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />
        }>
        <View className="w-full max-w-[720px] native:tablet:max-w-full self-center">
        <MonthSelector period={period} setPeriod={setPeriod} />

        {error && <ErrorBanner message={error} onRetry={load} className="mb-4" />}

        {loading && !data ? (
          <View className="items-center justify-center rounded-3xl bg-card border border-border py-12 shadow-sm">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text className="mt-3 font-semibold text-xs text-muted-foreground">
              Calculating your monthly totals...
            </Text>
          </View>
        ) : null}

        {data ? (
          <>
            {/* Available to Spend hero on the navy brand surface */}
            <EnterView index={0} className="mb-4 rounded-3xl bg-navy p-5 shadow-md">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-navy-foreground/15">
                    <Icon as={WalletCards} size={16} className="text-navy-foreground" />
                  </View>
                  <Text className="font-bold text-micro uppercase tracking-widest text-navy-foreground/80">
                    Available to Spend
                  </Text>
                </View>
                <View className="rounded-full bg-navy-foreground/15 px-3 py-1">
                  <Text className="font-semibold text-2xs text-navy-foreground">{period}</Text>
                </View>
              </View>

              <Text
                className="mb-5 text-3xl font-extrabold tracking-tight text-navy-foreground"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatCompactAmount(data.balanceMinor)}
              </Text>

              <View className="flex-row items-center gap-3">
                <View className="flex-1 min-w-0 rounded-2xl bg-navy-foreground/10 p-3">
                  <View className="mb-1 flex-row items-center gap-2">
                    <Icon as={ArrowUpRight} size={14} className="text-navy-foreground/70" />
                    <Text className="font-semibold text-xs text-navy-foreground/70" numberOfLines={1}>Total Income</Text>
                  </View>
                  <Text className="font-bold text-base text-navy-foreground" numberOfLines={1} adjustsFontSizeToFit>
                    {formatCompactAmount(data.incomeMinor)}
                  </Text>
                </View>

                <View className="flex-1 min-w-0 rounded-2xl bg-navy-foreground/10 p-3">
                  <View className="mb-1 flex-row items-center gap-2">
                    <Icon as={ArrowDownLeft} size={14} className="text-navy-foreground/70" />
                    <Text className="font-semibold text-xs text-navy-foreground/70" numberOfLines={1}>Total Spent</Text>
                  </View>
                  <Text className="font-bold text-base text-navy-foreground" numberOfLines={1} adjustsFontSizeToFit>
                    {formatCompactAmount(data.expenseMinor)}
                  </Text>
                </View>
              </View>
            </EnterView>

            {/* Quick Action Shortcuts */}
            <EnterView index={1} className="mb-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View className="flex-row items-start justify-between">
                <QuickActionTile
                  icon={ArrowDownLeft}
                  label="Expense"
                  tone="danger"
                  index={0}
                  onPress={() => router.push('/(resident)/expense-manager/add-expense' as any)}
                />
                <QuickActionTile
                  icon={ArrowUpRight}
                  label="Income"
                  tone="success"
                  index={1}
                  onPress={() => router.push('/(resident)/expense-manager/add-income' as any)}
                />
                <QuickActionTile
                  icon={Wallet}
                  label="Pay"
                  tone="primary"
                  index={2}
                  onPress={() => router.push('/(resident)/expense-manager/pay' as any)}
                />
                <QuickActionTile
                  icon={ReceiptText}
                  label="History"
                  tone="info"
                  index={2}
                  onPress={() => router.push('/(resident)/expense-manager/transactions' as any)}
                />
                <QuickActionTile
                  icon={Target}
                  label="Budget"
                  tone="primary"
                  index={3}
                  onPress={() => router.push('/(resident)/expense-manager/budgets' as any)}
                />
              </View>
            </EnterView>

            {/* Spending Map Section */}
            <EnterView index={2} className="mb-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View className="mb-4 flex-row items-center justify-between gap-2">
                <View className="flex-1 min-w-0">
                  <Text accessibilityRole="header" className="font-bold text-lg tracking-tight text-foreground">Spending Breakdown</Text>
                  <Text className="text-xs text-muted-foreground">Top monthly expenditure</Text>
                </View>
                <Pressable
                  onPress={() => router.push('/(resident)/expense-manager/reports' as any)}
                  accessibilityRole="button"
                  className="min-h-[2.75rem] flex-row items-center gap-1 rounded-full bg-secondary px-4 active:opacity-75">
                  <Text className="font-bold text-xs text-primary-ink">All Reports</Text>
                  <Icon as={ChevronRight} size={14} className="text-primary" />
                </Pressable>
              </View>

              {categories.length ? (
                categories.map((c, i) => {
                  const p = largest ? Math.round((c.amountMinor / largest) * 100) : 0;
                  const barColor = CATEGORY_COLORS[i % CATEGORY_COLORS.length];
                  return (
                    <View key={c._id.categoryId} className={i ? 'mt-4' : ''}>
                      <View className="mb-2 flex-row items-center justify-between gap-2">
                        <View className="flex-1 min-w-0 flex-row items-center gap-2">
                          <View
                            style={{ backgroundColor: barColor }}
                            className="size-2.5 rounded-full"
                          />
                          <Text className="flex-1 font-semibold text-sm text-foreground" numberOfLines={1}>
                            {c._id.categoryName}
                          </Text>
                        </View>
                        <Text className="font-semibold text-sm text-foreground">
                          {formatCompactAmount(c.amountMinor)}
                        </Text>
                      </View>
                      <View className="h-2 overflow-hidden rounded-full bg-muted">
                        <View
                          style={{ width: `${p}%`, backgroundColor: barColor }}
                          className="h-full rounded-full"
                        />
                      </View>
                    </View>
                  );
                })
              ) : (
                <View className="items-center py-6">
                  <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                    <Icon as={PieChart} size={24} className="text-muted-foreground" />
                  </View>
                  <Text className="mt-3 font-bold text-sm text-foreground">
                    No expenses recorded yet
                  </Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">
                    Tap Add Expense above to start tracking.
                  </Text>
                </View>
              )}
            </EnterView>

            {/* Monthly Budget Pulse */}
            <EnterView index={3} className="mb-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 flex-row items-center gap-3 pe-2">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-warning-soft">
                    <Icon as={Target} size={20} className="text-warning" />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="font-bold text-sm text-foreground">
                      {budget ? 'Monthly Spending Target' : 'Set Monthly Budget'}
                    </Text>
                    <Text className="mt-0.5 text-xs text-muted-foreground">
                      {budget
                        ? `${progress}% used • ${formatINR(
                            Math.max(0, budget.amountMinor - data.expenseMinor)
                          )} left`
                        : 'Establish a spending target to keep monthly goals on track.'}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => router.push('/(resident)/expense-manager/budgets' as any)}
                  accessibilityRole="button"
                  accessibilityLabel="Budget"
                  className="h-touch w-touch items-center justify-center rounded-full active:bg-muted">
                  <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
                </Pressable>
              </View>

              {budget ? (
                <View className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <View
                    className="h-full rounded-full bg-warning"
                    style={{ width: `${progress}%` }}
                  />
                </View>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 self-start"
                  onPress={() => router.push('/(resident)/expense-manager/budgets' as any)}>
                  Create Target
                </Button>
              )}
            </EnterView>

            {/* Recent Activity (Strict 3-Item Limit per Catalog Rule V.1) */}
            <EnterView index={4}>
              <View className="mb-3 mt-2 flex-row items-center justify-between px-1">
                <Text accessibilityRole="header" className="font-bold text-lg tracking-tight text-foreground">Recent Activity</Text>
                <Pressable
                  onPress={() => router.push('/(resident)/expense-manager/transactions' as any)}
                  accessibilityRole="button"
                  className="min-h-[2.75rem] flex-row items-center gap-1 rounded-full bg-secondary px-4 active:opacity-75">
                  <Text className="font-bold text-xs text-primary-ink">View All</Text>
                  <Icon as={ChevronRight} size={14} className="text-primary" />
                </Pressable>
              </View>

              {data.recentTransactions.length ? (
                data.recentTransactions
                  .slice(0, 3)
                  .map((item) => (
                    <TransactionRow
                      key={item._id}
                      item={item}
                      onPress={() =>
                        router.push(`/(resident)/expense-manager/transactions/${item._id}` as any)
                      }
                    />
                  ))
              ) : (
                <View className="items-center justify-center rounded-3xl bg-card border border-border p-6 shadow-sm">
                  <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                    <Icon as={ReceiptText} size={24} className="text-muted-foreground" />
                  </View>
                  <Text className="mt-3 text-xs text-muted-foreground">
                    No transactions recorded for {period}.
                  </Text>
                </View>
              )}
            </EnterView>
          </>
        ) : null}
        </View>
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Transaction Form (Add & Edit)
// ─────────────────────────────────────────────────────────────────────────────
function TransactionForm({
  type,
  id,
  onDone,
}: {
  type: TransactionType;
  id?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  // Coming back from Pay: amount, payee and note are pre-filled and a screenshot is requested.
  const payParams = useLocalSearchParams<{ amount?: string; merchant?: string; notes?: string; paid?: string; sharedUri?: string; sharedName?: string; sharedType?: string }>();
  const cameFromPay = !id && payParams.paid === '1';
  const [currentSlide, setCurrentSlide] = useState<0 | 1>(id ? 1 : 0);
  const [categories, setCategories] = useState<PersonalExpenseCategory[]>([]);
  const [form, setForm] = useState({
    amount: cameFromPay ? String(payParams.amount || '') : '',
    categoryId: '',
    transactionDate: localDate(),
    paymentMethod: 'UPI',
    paymentSettlement: (cameFromPay ? 'PAID' : 'UNPAID') as 'PAID' | 'UNPAID',
    merchantOrSource: cameFromPay ? String(payParams.merchant || '') : '',
    reference: '',
    notes: cameFromPay ? String(payParams.notes || '') : '',
  });
  const [receipt, setReceipt] = useState<ReceiptUpload | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<PersonalExpenseTransaction['receipt']>(null);
  const [removeSavedReceipt, setRemoveSavedReceipt] = useState(false);
  const [review, setReview] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocrFeedback, setOcrFeedback] = useState<{ tone: 'info' | 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    service
      .categories()
      .then((cats) => {
        setCategories(cats);
        const defaults = cats.filter((category) => category.type === type);
        if (defaults.length > 0) {
          setForm((c) => ({
            ...c,
            categoryId: c.categoryId || defaults[0].id,
          }));
        }
      })
      .catch((reason) => setError(reason?.message || 'Unable to load categories.'));

    if (!id) return;
    service
      .transaction(id)
      .then((transaction) => {
        setForm({
          amount: String(transaction.amountMinor / 100),
          categoryId: transaction.categoryId,
          transactionDate: transaction.transactionDate,
          paymentMethod: transaction.paymentMethod,
          paymentSettlement: transaction.paymentSettlement || 'UNPAID',
          merchantOrSource: transaction.merchantOrSource || '',
          reference: transaction.reference || '',
          notes: transaction.notes || '',
        });
        setSavedReceipt(transaction.receipt || null);
        setReview(transaction.receipt?.ocr || null);
      })
      .catch((reason) => setError(reason?.message || 'Unable to load transaction.'));
  }, [id, type]);

  const choices = categories.filter((category) => category.type === type);

  const scanReceipt = async (targetReceipt?: ReceiptUpload) => {
    const fileToScan = targetReceipt || receipt;
    if (!fileToScan) return;
    setScanning(true);
    setOcrFeedback(null);
    setError(null);
    try {
      const outcome = await service.previewReceipt(fileToScan);
      if (outcome?.status === 'COMPLETED' && outcome.result) {
        const res = outcome.result;
        setReview(res);

        const confidenceFor = (field: 'total' | 'date' | 'merchant' | 'reference') => res.fieldConfidence?.[field]?.score;
        const canPrefill = (field: 'total' | 'date' | 'merchant' | 'reference') => {
          const score = confidenceFor(field);
          return score == null || score >= 80;
        };
        const newAmount =
          canPrefill('total') && res.totalAmount != null
            ? String(res.totalAmount)
            : canPrefill('total') && res.totalMinor != null
            ? String(res.totalMinor / 100)
            : form.amount;
        const newDate =
          canPrefill('date') && /^\d{4}-\d{2}-\d{2}$/.test(res.expenseDate || res.receiptDate || '')
            ? res.expenseDate || res.receiptDate
            : form.transactionDate;
        const newMerchant = canPrefill('merchant') ? (res.merchant || form.merchantOrSource) : form.merchantOrSource;
        const newRef = canPrefill('reference') ? (res.receiptNumber || res.transactionReference || form.reference) : form.reference;
        const matchedCategory = res.suggestedCategory
          ? categories.find(
              (c) =>
                c.name.toLowerCase() === res.suggestedCategory.toLowerCase() &&
                c.type === type
            )
          : null;
        const newMethod =
          res.isPaymentScreenshot || res.paymentMethod === 'UPI' ? 'UPI' : form.paymentMethod;

        setForm((current) => ({
          ...current,
          amount: newAmount,
          transactionDate: newDate,
          merchantOrSource: newMerchant,
          reference: newRef,
          paymentSettlement: 'PAID',
          ...(matchedCategory ? { categoryId: matchedCategory.id } : {}),
          ...(newMethod ? { paymentMethod: newMethod } : {}),
        }));

        const reviewMessage = res.warnings?.[0]?.message || 'Review highlighted fields before saving.';
        setOcrFeedback({
          tone: res.needsReview ? 'info' : 'success',
          message: res.needsReview
            ? `Receipt scanned. Only high-confidence fields were pre-filled. ${reviewMessage}`
            : `Successfully extracted: ${newMerchant ? `${newMerchant} • ` : ''}₹${newAmount || '0.00'}${newRef ? ` • #${newRef}` : ''}`,
        });
        // Automatically advance to Page 2 (Extracted Details)
        setTimeout(() => {
          setCurrentSlide(1);
        }, 500);
      } else {
        setOcrFeedback({
          tone: 'error',
          message: outcome?.error || 'Could not auto-extract details. Tap Next to enter details manually.',
        });
      }
    } catch (err: any) {
      setOcrFeedback({
        tone: 'error',
        message: err?.message || 'Unable to scan receipt. Please enter details manually.',
      });
    } finally {
      setScanning(false);
    }
  };

  const chooseReceipt = async () => {
    try {
      const asset = await pickReceipt();
      if (!asset) return;
      if (asset.size && asset.size > 10 * 1024 * 1024) {
        return setError('Receipt must be 10 MB or smaller.');
      }
      const newReceipt: ReceiptUpload = {
        uri: asset.uri,
        name: asset.name || 'receipt',
        type: asset.type || 'application/octet-stream',
        size: asset.size,
        file: asset.file,
      };
      setReceipt(newReceipt);
      setReview(null);
      setError(null);
      // Attaching receipt implies paid settlement
      setForm((current) => ({ ...current, paymentSettlement: 'PAID' }));
      // Auto-scan on upload
      scanReceipt(newReceipt);
    } catch {
      setError('Unable to select the receipt.');
    }
  };

  // A screenshot shared into Nahom from another app (e.g. GPay > Share > Nahom) arrives as params.
  useEffect(() => {
    if (id || !payParams.sharedUri) return;
    const shared: ReceiptUpload = {
      uri: String(payParams.sharedUri),
      name: String(payParams.sharedName || 'shared-receipt'),
      type: String(payParams.sharedType || 'image/jpeg'),
    };
    setReceipt(shared);
    setReview(null);
    setError(null);
    setForm((current) => ({ ...current, paymentSettlement: 'PAID' }));
    scanReceipt(shared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payParams.sharedUri]);

  const chooseSettlement = (value: 'PAID' | 'UNPAID') => {
    if (value === 'PAID') {
      return setForm((current) => ({ ...current, paymentSettlement: value }));
    }
    if (!receipt && !savedReceipt) {
      return setForm((current) => ({ ...current, paymentSettlement: value }));
    }
    Alert.alert(
      'Remove receipt?',
      'Changing to Unpaid keeps the saved receipt only if you stay Paid. Confirm to remove the receipt.',
      [
        { text: 'Keep Paid', style: 'cancel' },
        {
          text: 'Remove receipt',
          style: 'destructive',
          onPress: () => {
            setReceipt(null);
            setRemoveSavedReceipt(Boolean(savedReceipt));
            setForm((current) => ({ ...current, paymentSettlement: value }));
          },
        },
      ]
    );
  };

  const submit = async () => {
    const invalid = validateTransaction(form);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const input: TransactionInput = {
        type,
        amount: rupeesToNumber(form.amount),
        categoryId: form.categoryId,
        transactionDate: form.transactionDate,
        paymentMethod: form.paymentMethod as any,
        paymentSettlement: receipt ? 'PAID' : form.paymentSettlement,
        merchantOrSource: form.merchantOrSource.trim(),
        reference: form.reference ? form.reference.trim() : null,
        notes: form.notes,
      };

      const write = id
        ? await service.updateTransaction(id, input)
        : await service.createTransaction(input);
      let transaction = write.transaction;

      if (removeSavedReceipt) {
        transaction = await service.deleteReceipt(transaction._id);
      }

      if (receipt) {
        setProcessing(true);
        try {
          transaction = await service.uploadReceipt(transaction._id, receipt);
          setSavedReceipt(transaction.receipt || null);
          setReview(transaction.receipt?.ocr || null);
          setReceipt(null);
        } catch (uploadErr: any) {
          console.warn('Receipt upload warning:', uploadErr);
          Alert.alert(
            'Receipt Attachment Note',
            'Transaction recorded, but receipt attachment could not be uploaded: ' +
              (uploadErr?.message || 'Upload failed')
          );
        }
      }

      if (write.duplicateWarning) {
        Alert.alert(
          'Possible duplicate',
          'A similar transaction exists. Your transaction was saved.'
        );
      }
      if (onDone) {
        onDone();
      } else {
        router.back();
      }
    } catch (reason: any) {
      setError(reason?.message || 'Unable to save transaction.');
    } finally {
      setProcessing(false);
      setSaving(false);
    }
  };

  const retryOcr = async () => {
    if (!id) return;
    setProcessing(true);
    setError(null);
    try {
      const transaction = await service.retryReceiptOcr(id);
      setSavedReceipt(transaction.receipt || null);
      setReview(transaction.receipt?.ocr || null);
    } catch (reason: any) {
      setError(reason?.message || 'Unable to process this receipt.');
    } finally {
      setProcessing(false);
    }
  };

  const screenTitle = id
    ? `Edit ${type === 'EXPENSE' ? 'Expense' : 'Income'}`
    : `Add ${type === 'EXPENSE' ? 'Expense' : 'Income'}`;

  return (
    <ScreenShell title={screenTitle} showBackButton onBackPress={onDone} hideBottomNav>
      {/* =========================================================================
          TWO-SLIDE PAGE INDICATOR
         ========================================================================= */}
      <View className="mx-4 mb-3 rounded-2xl bg-card border border-border px-4 py-3 shadow-xs">
        <View className="flex-row items-center gap-2 mb-2">
          {[0, 1].map((idx) => {
            const isActive = idx === currentSlide;
            const isCompleted = idx < currentSlide;
            return (
              <Pressable
                accessibilityState={{ selected: !!(isCompleted || isActive) }}
                hitSlop={{ top: 18, bottom: 18 }}
                key={idx}
                onPress={() => setCurrentSlide(idx as 0 | 1)}
                className={`h-2 flex-1 rounded-full ${
                  isCompleted || isActive ? 'bg-primary' : 'bg-muted'
                } active:opacity-70`}
                accessibilityRole="button"
                accessibilityLabel={`Go to Slide ${idx + 1}`}
              />
            );
          })}
        </View>
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-bold text-foreground">
            {currentSlide === 0 ? '1. Upload Receipt & Scan' : '2. Extracted Details & Save'}
          </Text>
          <Text className="text-2xs font-bold text-muted-foreground">
            Step {currentSlide + 1} of 2
          </Text>
        </View>
      </View>

      <KeyboardAwareScrollView {...screenScrollProps}
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 80, gap: 16, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* =========================================================================
            SLIDE 0 (PAGE 1): RECEIPT UPLOAD & SCAN
           ========================================================================= */}
        {currentSlide === 0 && (
          <>
            {cameFromPay && !receipt ? (
              <View className="mb-3 rounded-2xl border border-primary/30 bg-primary/10 p-4 gap-2">
                <Text className="text-sm font-bold text-foreground">Payment done? Add the screenshot</Text>
                <Text className="text-xs text-muted-foreground">
                  Upload the payment screenshot and we will read the amount and details for you.
                </Text>
                <Button variant="default" onPress={chooseReceipt}>
                  <Text className="text-xs font-bold text-primary-foreground">Upload screenshot</Text>
                </Button>
              </View>
            ) : null}
            <Card className="rounded-3xl shadow-sm p-4 gap-4">
              <View className="flex-row items-center gap-2 border-b border-border pb-3">
                <View className="h-10 w-10 rounded-full bg-primary/10 items-center justify-center">
                  <Icon as={FileText} size={16} className="text-primary" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text className="text-sm font-bold text-foreground">Receipt / Proof Document</Text>
                  <Text className="text-2xs text-muted-foreground" numberOfLines={2}>
                    Upload a bill, invoice, or payment screenshot for auto-extraction
                  </Text>
                </View>
              </View>

              {receipt ? (
                <View className="gap-3 rounded-2xl bg-muted p-3">
                  <View className="flex-row items-center justify-between">
                    <Text className="flex-1 me-2 font-bold text-xs text-foreground" numberOfLines={1}>
                      {receipt.name}
                    </Text>
                    <View className="flex-row gap-3">
                      <Pressable accessibilityRole="button" className="min-h-[2.75rem] justify-center active:opacity-70" onPress={chooseReceipt} hitSlop={8}>
                        <Text className="text-xs font-bold text-primary-ink">Replace</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        className="min-h-[2.75rem] justify-center active:opacity-70"
                        onPress={() => {
                          setReceipt(null);
                          setReview(null);
                          setOcrFeedback(null);
                        }}
                        hitSlop={8}>
                        <Text className="text-xs font-bold text-danger">Remove</Text>
                      </Pressable>
                    </View>
                  </View>

                  {receipt.type.startsWith('image/') && (
                    <Image
                      accessible accessibilityLabel="Attached receipt"
                      source={{ uri: receipt.uri }}
                      className="h-44 w-full rounded-xl bg-card border border-border"
                      resizeMode="contain"
                    />
                  )}

                  <Button
                    variant="default"
                    loading={scanning}
                    disabled={scanning}
                    onPress={() => scanReceipt()}
                    className="mt-1">
                    <Text className="text-xs font-bold text-primary-foreground">
                      {scanning ? 'Scanning & Extracting Text…' : 'Scan & Auto-Extract Details'}
                    </Text>
                  </Button>
                </View>
              ) : (
                <View className="gap-3 rounded-2xl border border-dashed border-input bg-muted p-6 items-center justify-center">
                  <View className="h-12 w-12 rounded-full bg-primary/10 items-center justify-center mb-1">
                    <Icon as={UploadCloud} size={24} className="text-primary" />
                  </View>
                  <Text className="font-bold text-sm text-foreground text-center">
                    Upload Bill, Invoice, or Receipt
                  </Text>
                  <Text className="text-xs text-muted-foreground text-center px-4">
                    Supports JPG, PNG, WEBP, or PDF. We'll automatically extract vendor, bill #, date, and total amount.
                  </Text>
                  <Button variant="default" onPress={chooseReceipt} className="mt-2 w-full max-w-xs">
                    Select Receipt Document
                  </Button>
                </View>
              )}

              {/* Saved Receipt on Existing Transaction */}
              {savedReceipt && !removeSavedReceipt ? (
                <View className="rounded-2xl bg-muted p-3">
                  <Text className="font-bold text-xs text-foreground">
                    Saved Receipt: {savedReceipt.originalName}
                  </Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">
                    {savedReceipt.ocrStatus === 'COMPLETED'
                      ? 'Receipt details extracted and ready.'
                      : savedReceipt.ocrError || 'Receipt stored for records.'}
                  </Text>
                  {id && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 self-start"
                      disabled={processing}
                      onPress={retryOcr}>
                      {processing ? 'Processing Receipt...' : 'Retry OCR Scan'}
                    </Button>
                  )}
                </View>
              ) : null}

              {/* OCR Feedback Message */}
              {ocrFeedback ? (
                <View
                  className={`rounded-xl border p-3 gap-2 ${
                    ocrFeedback.tone === 'error'
                      ? 'border-danger/20 bg-danger-soft'
                      : ocrFeedback.tone === 'success'
                      ? 'border-success/20 bg-success-soft'
                      : 'border-warning/20 bg-warning-soft'
                  }`}>
                  <View className="flex-row items-start gap-2">
                    {ocrFeedback.tone === 'success' ? (
                      <Icon as={CheckCircle2} size={16} className="text-success mt-0.5 shrink-0" />
                    ) : (
                      <Icon as={AlertTriangle}
                        size={16}
                        className={
                          ocrFeedback.tone === 'error'
                            ? 'text-danger mt-0.5 shrink-0'
                            : 'text-warning mt-0.5 shrink-0'
                        }
                      />
                    )}
                    <Text
                      className={`flex-1 text-xs font-medium leading-relaxed ${
                        ocrFeedback.tone === 'error'
                          ? 'text-danger'
                          : ocrFeedback.tone === 'success'
                          ? 'text-success font-semibold'
                          : 'text-warning'
                      }`}>
                      {ocrFeedback.message}
                    </Text>
                  </View>
                </View>
              ) : null}
            </Card>

            {/* Slide 0 Action Row */}
            <View className="pt-2 pb-6 gap-3">
              <Button
                variant="default"
                onPress={() => setCurrentSlide(1)}
                className="w-full">
                <View className="flex-row items-center justify-center gap-2">
                  <Text className="text-primary-foreground font-bold text-base">
                    Next: Review Extracted Details
                  </Text>
                  <Icon as={ArrowRight} size={18} className="text-primary-foreground" />
                </View>
              </Button>

              {!receipt && (
                <Pressable
                  onPress={() => setCurrentSlide(1)}
                  className="min-h-touch items-center justify-center active:opacity-70"
                  accessibilityRole="button"
                  accessibilityLabel="Skip receipt and enter details manually">
                  <Text className="text-xs font-bold text-muted-foreground">
                    Skip receipt & enter details manually →
                  </Text>
                </Pressable>
              )}
            </View>
          </>
        )}

        {/* =========================================================================
            SLIDE 1 (PAGE 2): EXTRACTED DETAILS & SAVE
           ========================================================================= */}
        {currentSlide === 1 && (
          <>
            {/* OCR Confidence Header if available */}
            {review && (
              <View className="flex-row items-center justify-between rounded-2xl bg-info-soft p-3">
                <View className="flex-row items-center gap-2">
                  <Icon as={Sparkles} size={16} className="text-primary" />
                  <Text className="font-bold text-xs text-foreground">
                    {review.isPaymentScreenshot ? 'Payment Proof Extracted' : 'Receipt Extracted'}
                  </Text>
                </View>
                {review.confidence != null && (
                  <StatusBadge
                    label={`${review.confidence}% Match`}
                    variant={review.confidence >= 80 ? 'success' : 'warning'}
                    size="sm"
                  />
                )}
              </View>
            )}

            {/* Section 1: The 4 Core Tracking Fields */}
            <Card className="rounded-3xl shadow-sm p-4 gap-4">
              <View className="flex-row items-center gap-2 border-b border-border pb-3">
                <View className="h-10 w-10 rounded-full bg-primary/10 items-center justify-center">
                  <Icon as={ReceiptText} size={16} className="text-primary" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text className="text-sm font-bold text-foreground">Extracted Bill Details</Text>
                  <Text className="text-2xs text-muted-foreground" numberOfLines={2}>
                    Auto-extracted from your receipt or entered manually
                  </Text>
                </View>
              </View>

              {/* 1. Vendor / Payee Name */}
              <TextInput
                label="Vendor / Payee Name"
                value={form.merchantOrSource}
                placeholder="Enter vendor, store, or payee name"
                onChangeText={(merchantOrSource) => setForm((c) => ({ ...c, merchantOrSource }))}
              />

              {/* 2. Invoice # / Bill # / Ref ID */}
              <TextInput
                label="Invoice # / Bill # / Ref ID"
                value={form.reference}
                placeholder="Enter invoice, bill number, or ref ID"
                onChangeText={(reference) => setForm((c) => ({ ...c, reference }))}
              />

              {/* 3. Expense Date */}
              <TextInput
                label="Expense Date (YYYY-MM-DD)"
                value={form.transactionDate}
                placeholder="YYYY-MM-DD"
                onChangeText={(transactionDate) => setForm((c) => ({ ...c, transactionDate }))}
              />

              {/* 4. Total Amount (Required) */}
              <TextInput
                label="Total Amount (₹)"
                required
                value={form.amount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                onChangeText={(amount) => setForm((c) => ({ ...c, amount }))}
              />
            </Card>

            {/* Section 2: Classification & Settlement */}
            <Card className="rounded-3xl shadow-sm p-4 gap-3">
              <Text className="font-bold text-sm text-foreground">Classification & Payment</Text>

              <Text className="font-semibold text-xs text-foreground mt-1">Category</Text>
              <View className="flex-row flex-wrap gap-2">
                {choices.map((cat) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: form.categoryId === cat.id }}
                    key={cat.id}
                    onPress={() => setForm((c) => ({ ...c, categoryId: cat.id }))}
                    className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                      form.categoryId === cat.id
                        ? 'border-primary bg-primary'
                        : 'border-transparent bg-muted'
                    }`}>
                    <Text
                      className={`font-bold text-xs ${
                        form.categoryId === cat.id ? 'text-primary-foreground' : 'text-foreground'
                      }`}>
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text className="font-semibold text-xs text-foreground mt-2">Payment Method</Text>
              <View className="flex-row flex-wrap gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: form.paymentMethod === method }}
                    key={method}
                    onPress={() => setForm((c) => ({ ...c, paymentMethod: method }))}
                    className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                      form.paymentMethod === method
                        ? 'border-primary bg-primary'
                        : 'border-transparent bg-muted'
                    }`}>
                    <Text
                      className={`font-bold text-xs ${
                        form.paymentMethod === method ? 'text-primary-foreground' : 'text-foreground'
                      }`}>
                      {method.replace('_', ' ')}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text className="font-semibold text-xs text-foreground mt-2">Settlement Status</Text>
              <View className="flex-row gap-2">
                {(['PAID', 'UNPAID'] as const).map((settlement) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: form.paymentSettlement === settlement }}
                    key={settlement}
                    onPress={() => chooseSettlement(settlement)}
                    className={`min-h-touch flex-1 items-center justify-center rounded-full border px-3 active:opacity-80 ${
                      form.paymentSettlement === settlement
                        ? 'border-primary bg-primary'
                        : 'border-transparent bg-muted'
                    }`}>
                    <Text
                      className={`font-bold text-xs ${
                        form.paymentSettlement === settlement ? 'text-primary-foreground' : 'text-foreground'
                      }`}>
                      {settlement === 'PAID' ? 'Paid' : 'Unpaid'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Card>

            {/* Slide 1 Navigation & Submit Row */}
            <View className="pt-2 pb-6 gap-3">
              {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
              <View className="flex-row gap-3">
                <Button
                  variant="outline"
                  onPress={() => setCurrentSlide(0)}
                  className="flex-1">
                  <View className="flex-row items-center justify-center gap-2">
                    <Icon as={ArrowLeft} size={16} className="text-foreground" />
                    <Text className="font-bold text-sm text-foreground">Back to Receipt</Text>
                  </View>
                </Button>

                <Button
                  variant="default"
                  loading={saving || processing}
                  disabled={saving || processing}
                  onPress={submit}
                  className="flex-1">
                  <Text className="font-bold text-base text-primary-foreground">
                    {saving ? 'Saving...' : 'Save Expense'}
                  </Text>
                </Button>
              </View>
            </View>
          </>
        )}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

export const AddExpenseScreen = () => <TransactionForm type="EXPENSE" />;
export const AddIncomeScreen = () => <TransactionForm type="INCOME" />;

// ─────────────────────────────────────────────────────────────────────────────
// 3. Transaction History Screen
// ─────────────────────────────────────────────────────────────────────────────
export function TransactionHistoryScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [items, setItems] = useState<PersonalExpenseTransaction[]>([]);
  const [categories, setCategories] = useState<PersonalExpenseCategory[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [type, setType] = useState<TransactionType | undefined>();
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (reset = false) => {
    setLoading(true);
    setError(null);
    try {
      const targetPage = reset ? 1 : page;
      const result = await service.transactions({
        page: targetPage,
        limit: 25,
        type,
        categoryId,
        startDate,
        endDate,
      });
      setItems(reset ? result.items : [...items, ...result.items]);
      setPage(targetPage + 1);
      setTotalPages(result.totalPages);
    } catch (e: any) {
      setError(e?.message || 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    service
      .categories()
      .then(setCategories)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void load(true);
  }, [type, categoryId, startDate, endDate]);

  const shown = items.filter((item) =>
    `${item.categoryName} ${item.merchantOrSource} ${item.notes}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <ScreenShell title="Transactions" subtitle="Full financial ledger" showBackButton>
      <KeyboardAwareScrollView {...screenScrollProps} className="px-4" contentContainerStyle={{ paddingBottom: 100 }}>
        {error && <ErrorBanner message={error} onRetry={() => load(true)} className="mb-3" />}

        <TextInput
          accessibilityLabel={"Search by category, merchant, note..."}
          placeholder="Search by category, merchant, note..."
          value={search}
          onChangeText={setSearch}
          containerClassName="mb-3"
        />

        {/* Type Filter Chips */}
        <View className="mb-3 flex-row gap-2">
          {([undefined, 'EXPENSE', 'INCOME'] as const).map((val) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: type === val }}
              key={val || 'all'}
              onPress={() => setType(val)}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                type === val ? 'border-primary bg-primary' : 'border-transparent bg-card'
              }`}>
              <Text
                className={`font-bold text-xs ${
                  type === val ? 'text-primary-foreground' : 'text-foreground'
                }`}>
                {val === 'EXPENSE' ? 'Expenses' : val === 'INCOME' ? 'Income' : 'All Types'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Category Chips */}
        <Text className="mb-2 font-bold text-micro uppercase text-muted-foreground">Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-3 -mx-4 px-4 py-0.5"
          contentContainerClassName="gap-2 items-center pe-6">
          <Pressable
            accessibilityState={{ selected: !categoryId }}
            accessibilityRole="button"
            onPress={() => setCategoryId(undefined)}
            className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
              !categoryId ? 'border-primary bg-primary shadow-xs' : 'border-transparent bg-card'
            }`}>
            <Text
              className={`font-bold text-xs ${
                !categoryId ? 'text-primary-foreground' : 'text-muted-foreground'
              }`}>
              All Categories
            </Text>
          </Pressable>
          {categories
            .filter((c) => !type || c.type === type)
            .map((c) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: categoryId === c.id }}
                key={c.id}
                onPress={() => setCategoryId(c.id)}
                className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                  categoryId === c.id
                    ? 'border-primary bg-primary shadow-xs'
                    : 'border-transparent bg-card'
                }`}>
                <Text
                  className={`font-bold text-xs ${
                    categoryId === c.id ? 'text-primary-foreground' : 'text-muted-foreground'
                  }`}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
        </ScrollView>

        <View className="mb-4 flex-row gap-2">
          <TextInput
            accessibilityLabel={"Start date"}
            placeholder="From YYYY-MM-DD"
            value={startDate}
            onChangeText={setStartDate}
            containerClassName="flex-1"
          />
          <TextInput
            accessibilityLabel={"End date"}
            placeholder="To YYYY-MM-DD"
            value={endDate}
            onChangeText={setEndDate}
            containerClassName="flex-1"
          />
        </View>

        {shown.map((item) => (
          <TransactionRow
            key={item._id}
            item={item}
            onPress={() =>
              router.push(`/(resident)/expense-manager/transactions/${item._id}` as any)
            }
          />
        ))}

        {!loading && !shown.length && (
          <EmptyState
            title="No transactions found"
            description="Try selecting a different filter or date range."
            className="py-12"
          />
        )}

        {loading ? (
          <ActivityIndicator className="my-4" color={colors.primary} />
        ) : page <= totalPages ? (
          <Button variant="outline" onPress={() => load()} className="my-4">
            Load More Records
          </Button>
        ) : null}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Transaction Details Screen
// ─────────────────────────────────────────────────────────────────────────────
export function TransactionDetailsScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<PersonalExpenseTransaction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    service
      .transaction(id)
      .then(setItem)
      .catch((e) => setError(e?.message || 'Unable to load transaction.'));

  useEffect(() => {
    void load();
  }, [id]);

  const remove = () =>
    Alert.alert('Delete transaction?', 'This will permanently remove it from your records.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await service.deleteTransaction(id);
            router.back();
          } catch (e: any) {
            setError(e?.message || 'Unable to delete transaction.');
          }
        },
      },
    ]);

  return (
    <ScreenShell title="Transaction Details" showBackButton>
      <KeyboardAwareScrollView {...screenScrollProps} className="px-4" contentContainerStyle={{ paddingBottom: 80 }}>
        {error && <ErrorBanner message={error} onRetry={load} className="mb-3" />}

        {item ? (
          <>
            <EnterView index={0} className="mb-4 rounded-3xl bg-navy p-5 shadow-md">
              <View className="mb-3 flex-row items-center justify-between">
                <StatusBadge
                  label={item.type}
                  variant={item.type === 'INCOME' ? 'success' : 'danger'}
                />
                <Text className="text-xs font-medium text-navy-foreground/70">{item.transactionDate}</Text>
              </View>

              <Text
                className="mb-1 text-3xl font-extrabold tracking-tight text-navy-foreground"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatINR(item.amountMinor)}
              </Text>
              <Text className="font-semibold text-sm text-navy-foreground/80">
                {item.categoryName}
              </Text>
            </EnterView>

            <EnterView index={1} className="mb-4 rounded-3xl bg-card border border-border p-4 shadow-sm">
              <View>
                <View className="flex-row items-center justify-between gap-3 py-3">
                  <Text className="text-xs font-medium text-muted-foreground">Payment Method</Text>
                  <Text className="font-semibold text-sm text-foreground">
                    {item.paymentMethod.replace('_', ' ')}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3 border-t border-border py-3">
                  <Text className="text-xs font-medium text-muted-foreground">Settlement</Text>
                  <Text className="font-semibold text-sm text-foreground">
                    {item.paymentSettlement || 'PAID'}
                  </Text>
                </View>

                {item.merchantOrSource ? (
                  <View className="flex-row items-center justify-between gap-3 border-t border-border py-3">
                    <Text className="text-xs font-medium text-muted-foreground">Merchant / Payee</Text>
                    <Text className="flex-1 text-right font-semibold text-sm text-foreground" numberOfLines={2}>
                      {item.merchantOrSource}
                    </Text>
                  </View>
                ) : null}

                {item.notes ? (
                  <View className="border-t border-border py-3">
                    <Text className="mb-1 text-xs font-medium text-muted-foreground">Notes</Text>
                    <Text className="text-sm text-foreground">{item.notes}</Text>
                  </View>
                ) : null}
              </View>
            </EnterView>

            <Button
              variant="default"
              onPress={() => router.setParams({ edit: '1' })}
              className="mb-3">
              Edit Transaction
            </Button>

            <Button variant="destructive-outline" onPress={remove}>
              Delete Record
            </Button>
          </>
        ) : (
          <ActivityIndicator className="mt-12" color={colors.primary} />
        )}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

export function TransactionEditScreen({ onDone }: { onDone?: () => void } = {}) {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [type, setType] = useState<TransactionType>('EXPENSE');

  useEffect(() => {
    service.transaction(id).then((x) => setType(x.type));
  }, [id]);

  const handleDone = () => {
    if (onDone) {
      onDone();
    } else {
      router.setParams({ edit: '' });
    }
  };

  return <TransactionForm type={type} id={id} onDone={handleDone} />;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Categories Screen
// ─────────────────────────────────────────────────────────────────────────────
export function CategoriesScreen() {
  const [items, setItems] = useState<PersonalExpenseCategory[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    service
      .categories()
      .then(setItems)
      .catch((e) => setError(e?.message || 'Unable to load categories.'));

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const add = async () => {
    if (!name.trim()) return;
    try {
      await service.createCategory(name.trim(), type);
      setName('');
      load();
    } catch (e: any) {
      setError(e?.message || 'Unable to create category.');
    }
  };

  return (
    <ScreenShell title="Categories" subtitle="Manage expense and income tags" showBackButton>
      <KeyboardAwareScrollView {...screenScrollProps} className="px-4" contentContainerStyle={{ paddingBottom: 80 }}>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} className="mb-3" />}

        <Card className="rounded-3xl shadow-sm mb-4 p-4">
          <Text className="mb-2 font-bold text-sm text-foreground">New Category</Text>
          <TextInput
            accessibilityLabel={"Category name"}
            placeholder="e.g. Groceries, Gym, Streaming"
            value={name}
            onChangeText={setName}
            containerClassName="mb-3"
          />

          <View className="mb-3 flex-row gap-2">
            {(['EXPENSE', 'INCOME'] as TransactionType[]).map((x) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: type === x }}
                key={x}
                onPress={() => setType(x)}
                className={`min-h-touch flex-1 items-center justify-center rounded-full border px-3 active:opacity-80 ${
                  type === x ? 'border-primary bg-primary' : 'border-transparent bg-muted'
                }`}>
                <Text
                  className={`font-bold text-xs ${
                    type === x ? 'text-primary-foreground' : 'text-foreground'
                  }`}>
                  {x === 'EXPENSE' ? 'Expense' : 'Income'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button variant="default" size="sm" onPress={add}>
            Add Custom Category
          </Button>
        </Card>

        <Text accessibilityRole="header" className="mb-3 mt-2 px-1 font-bold text-lg tracking-tight text-foreground">
          Registered Categories ({items.length})
        </Text>

        {items.map((item) => (
          <Card key={item.id} className="mb-3 rounded-2xl p-4">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 min-w-0 flex-row items-center gap-3">
                <View
                  className={`h-11 w-11 items-center justify-center rounded-full ${
                    item.type === 'INCOME' ? 'bg-success-soft' : 'bg-primary/10'
                  }`}>
                  <Icon as={Tag} size={20} className={item.type === 'INCOME' ? 'text-success' : 'text-primary'} />
                </View>
                <View className="flex-1 min-w-0">
                  <Text className="font-bold text-sm text-foreground" numberOfLines={2}>{item.name}</Text>
                  <Text className="text-xs text-muted-foreground">{item.type}</Text>
                </View>
              </View>

              {!item.isDefault ? (
                <Pressable
                  onPress={() =>
                    Alert.alert(
                      'Delete category?',
                      'Existing transactions will keep this category name.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await service.deleteCategory(item.id);
                              load();
                            } catch (e: any) {
                              setError(e?.message || 'Unable to delete category.');
                            }
                          },
                        },
                      ]
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Delete category"
                  className="h-touch w-touch items-center justify-center rounded-full bg-danger-soft active:opacity-80">
                  <Icon as={Trash2} size={18} className="text-danger" />
                </Pressable>
              ) : (
                <StatusBadge label="Default" variant="neutral" size="sm" />
              )}
            </View>
          </Card>
        ))}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Budgets Screen
// ─────────────────────────────────────────────────────────────────────────────
export function BudgetsScreen() {
  const [period, setPeriod] = useState(localPeriod());
  const [categories, setCategories] = useState<PersonalExpenseCategory[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [c, b, d] = await Promise.all([
        service.categories(),
        service.budgets(period),
        service.dashboard(period),
      ]);
      setCategories(c.filter((x) => x.type === 'EXPENSE'));
      setBudgets(b);
      setDashboard(d);
    } catch (e: any) {
      setError(e?.message || 'Unable to load budgets.');
    }
  };

  useEffect(() => {
    void load();
  }, [period]);

  const save = async () => {
    if (!amount.trim()) return;
    try {
      await service.saveBudget({ period, categoryId, amount: rupeesToNumber(amount) });
      setAmount('');
      setCategoryId(null);
      load();
    } catch (e: any) {
      setError(e?.message || 'Unable to save budget.');
    }
  };

  return (
    <ScreenShell title="Monthly Budgets" subtitle="Target limits per category" showBackButton>
      <KeyboardAwareScrollView {...screenScrollProps} className="px-4" contentContainerStyle={{ paddingBottom: 80 }}>
        <MonthSelector period={period} setPeriod={setPeriod} />

        {error && <ErrorBanner message={error} onRetry={load} className="mb-3" />}

        <Card className="rounded-3xl shadow-sm mb-4 p-4">
          <Text className="mb-2 font-bold text-sm text-foreground">Set Budget Target</Text>

          <TextInput
            label="Target Amount (INR)"
            placeholder="0.00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            containerClassName="mb-3"
          />

          <Text className="mb-2 font-bold text-micro uppercase text-muted-foreground">Scope</Text>
          <View className="mb-3 flex-row flex-wrap gap-2">
            <Pressable
              accessibilityState={{ selected: !categoryId }}
              accessibilityRole="button"
              onPress={() => setCategoryId(null)}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                !categoryId ? 'border-primary bg-primary' : 'border-transparent bg-card'
              }`}>
              <Text
                className={`font-bold text-xs ${
                  !categoryId ? 'text-primary-foreground' : 'text-foreground'
                }`}>
                Overall Total
              </Text>
            </Pressable>
            {categories.map((c) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: categoryId === c.id }}
                key={c.id}
                onPress={() => setCategoryId(c.id)}
                className={`min-h-[2.75rem] justify-center rounded-full border px-4 active:opacity-80 ${
                  categoryId === c.id
                    ? 'border-primary bg-primary'
                    : 'border-transparent bg-card'
                }`}>
                <Text
                  className={`font-bold text-xs ${
                    categoryId === c.id ? 'text-primary-foreground' : 'text-foreground'
                  }`}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button variant="default" size="sm" onPress={save}>
            Save Target
          </Button>
        </Card>

        <Text className="mb-2 px-1 font-bold text-micro uppercase text-muted-foreground">
          Active Targets ({budgets.length})
        </Text>

        {budgets.map((b) => {
          const spent = b.categoryId
            ? dashboard?.categoryBreakdown.find((entry) => entry._id.categoryId === b.categoryId)
                ?.amountMinor || 0
            : dashboard?.expenseMinor || 0;
          const pct = Math.min(100, Math.round((spent / b.amountMinor) * 100));

          return (
            <Card key={b._id} className="mb-3 p-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pe-2">
                  <Text className="font-bold text-sm text-foreground">
                    {b.categoryId || 'Overall Community Budget'}
                  </Text>
                  <Text className="mt-0.5 text-lg font-bold text-foreground">
                    {formatINR(b.amountMinor)}
                  </Text>
                  <Text className="mt-1 text-xs text-muted-foreground">
                    {formatINR(spent)} spent • {formatINR(Math.max(0, b.amountMinor - spent))} left
                    ({pct}%)
                  </Text>
                </View>

                <Pressable
                  onPress={async () => {
                    try {
                      await service.deleteBudget(period, b.categoryId);
                      load();
                    } catch (e: any) {
                      setError(e?.message || 'Unable to delete budget.');
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Delete category"
                  className="h-touch w-touch items-center justify-center rounded-full bg-danger-soft active:opacity-80">
                  <Icon as={Trash2} size={18} className="text-danger" />
                </Pressable>
              </View>

              <View className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <View
                  className={`h-full rounded-full ${
                    pct >= 90 ? 'bg-danger' : pct >= 70 ? 'bg-warning' : 'bg-success'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </View>
            </Card>
          );
        })}

        {!budgets.length && (
          <EmptyState
            title="No budgets configured"
            description="Set a target above to monitor monthly limits."
            className="py-8"
          />
        )}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Monthly Reports Screen
// ─────────────────────────────────────────────────────────────────────────────
export function ReportsScreen() {
  const { colors } = useTheme();
  const [period, setPeriod] = useState(localPeriod());
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    service
      .dashboard(period)
      .then(setData)
      .catch((e) => setError(e?.message || 'Unable to load report.'));

  useEffect(() => {
    void load();
  }, [period]);

  return (
    <ScreenShell title="Monthly Report" subtitle="Financial synthesis & totals" showBackButton>
      <KeyboardAwareScrollView {...screenScrollProps} className="px-4" contentContainerStyle={{ paddingBottom: 80 }}>
        <MonthSelector period={period} setPeriod={setPeriod} />

        {error && <ErrorBanner message={error} onRetry={load} className="mb-3" />}

        {data ? (
          <>
            <Card className="rounded-3xl shadow-sm mb-4 p-5">
              <Text className="mb-2 font-bold text-micro uppercase text-muted-foreground">
                Monthly Net Cashflow
              </Text>
              <Text className="mb-4 text-3xl font-extrabold text-foreground">
                {formatINR(data.balanceMinor)}
              </Text>

              <View className="flex-row border-t border-border pt-3">
                <View className="flex-1">
                  <Text className="text-xs text-muted-foreground">Total Income</Text>
                  <Text className="mt-0.5 font-bold text-sm text-success">
                    {formatINR(data.incomeMinor)}
                  </Text>
                </View>
                <View className="flex-1 border-s border-border ps-3">
                  <Text className="text-xs text-muted-foreground">Total Expenses</Text>
                  <Text className="mt-0.5 font-bold text-sm text-danger">
                    {formatINR(data.expenseMinor)}
                  </Text>
                </View>
              </View>
            </Card>

            <Card className="rounded-3xl shadow-sm mb-4 p-4">
              <Text className="mb-3 font-bold text-sm text-foreground">
                Expense by Category
              </Text>
              {data.categoryBreakdown.length ? (
                data.categoryBreakdown.map((x) => (
                  <View
                    key={x._id.categoryId}
                    className="flex-row items-center justify-between border-b border-border py-2">
                    <Text className="font-bold text-xs text-foreground">{x._id.categoryName}</Text>
                    <Text className="font-bold text-xs text-foreground">
                      {formatINR(x.amountMinor)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text className="text-xs text-muted-foreground">No expenses this month.</Text>
              )}
            </Card>

            <Card className="rounded-3xl shadow-sm mb-4 p-4">
              <Text className="mb-3 font-bold text-sm text-foreground">
                Budget Utilization
              </Text>
              {data.budgets.length ? (
                data.budgets.map((b) => {
                  const spent = b.categoryId
                    ? data.categoryBreakdown.find((x) => x._id.categoryId === b.categoryId)
                        ?.amountMinor || 0
                    : data.expenseMinor;
                  const pct = Math.round((spent / b.amountMinor) * 100);

                  return (
                    <View
                      key={b._id}
                      className="flex-row items-center justify-between border-b border-border py-2">
                      <Text className="font-bold text-xs text-foreground">
                        {b.categoryId || 'Overall Community'}
                      </Text>
                      <Text className="font-bold text-xs text-foreground">{pct}% Used</Text>
                    </View>
                  );
                })
              ) : (
                <Text className="text-xs text-muted-foreground">
                  No budgets set for this month.
                </Text>
              )}
            </Card>
          </>
        ) : (
          <ActivityIndicator className="mt-12" color={colors.primary} />
        )}
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}
