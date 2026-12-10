import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated, Easing } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingDown,
  AlertCircle,
  ChevronRight,
} from 'lucide-react-native';
import { CARD_CLASS, TONE_ICON } from './FinanceCard';
import { type DashboardOverview, type RunwayAnalytics } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface FinancialSummaryCardsProps {
  overview?: DashboardOverview | null;
  runway?: RunwayAnalytics | null;
  onViewInflows?: () => void;
  onViewOutflows?: () => void;
  onOpenSimulator?: () => void;
}

const RUNWAY_MAX_MONTHS = 12;

/** Flat progress bar; a full bar means 12 or more months of expenses are covered. */
const RunwayBar: React.FC<{ months: number }> = ({ months }) => {
  const grow = useRef(new Animated.Value(0)).current;
  const pct = Math.max(0, Math.min(1, months / RUNWAY_MAX_MONTHS));
  const barColor = months >= 6 ? '#10B981' : months >= 3 ? '#F59E0B' : '#F43F5E';

  useEffect(() => {
    grow.setValue(0);
    Animated.timing(grow, { toValue: pct, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [grow, pct]);

  return (
    <View>
      <View className="h-2 overflow-hidden rounded-full bg-muted">
        <Animated.View
          style={{
            height: '100%',
            borderRadius: 999,
            backgroundColor: barColor,
            width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
      <View className="mt-1 flex-row justify-between">
        <Text className="text-[10px] text-muted-foreground">0</Text>
        <Text className="text-[10px] text-muted-foreground">6 months</Text>
        <Text className="text-[10px] text-muted-foreground">12+</Text>
      </View>
    </View>
  );
};

/** A tappable half-width tile (Collections / Expenses). */
const Tile: React.FC<{
  label: string;
  value: string;
  hint?: string;
  hintClass?: string;
  icon: any;
  tone: 'good' | 'bad';
  onPress?: () => void;
}> = ({ label, value, hint, hintClass, icon, tone, onPress }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    className="flex-1 rounded-2xl border border-border/60 bg-card p-4 active:opacity-80"
    accessibilityRole={onPress ? 'button' : undefined}
    accessibilityLabel={`${label} ${value}`}>
    <View className="mb-3 flex-row items-center justify-between">
      <View className={`h-9 w-9 items-center justify-center rounded-xl ${TONE_ICON[tone].bg}`}>
        <Icon as={icon} size={18} className={TONE_ICON[tone].fg} />
      </View>
      {onPress ? <Icon as={ChevronRight} size={16} className="text-muted-foreground" /> : null}
    </View>
    <Text className="text-xs text-muted-foreground">{label}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit className="mt-0.5 text-xl font-bold text-foreground">
      {value}
    </Text>
    {hint ? <Text className={`mt-0.5 text-[11px] ${hintClass || 'text-muted-foreground'}`}>{hint}</Text> : null}
  </Pressable>
);

export const FinancialSummaryCards: React.FC<FinancialSummaryCardsProps> = ({
  overview,
  runway,
  onViewInflows,
  onViewOutflows,
  onOpenSimulator,
}) => {
  if (!overview) return null;

  const totalIncome = overview.netCollectionsAfterRefunds ?? overview.grossSuccessfulCollections ?? (overview as any).totalIncome ?? 0;
  const totalExpenses =
    ((overview as any).totalExpensesIncurred ?? 0) > 0
      ? (overview as any).totalExpensesIncurred
      : (overview.recordedExpensePayments ?? 0) > 0
      ? overview.recordedExpensePayments
      : (overview.reconciledExpensePayments ?? (overview as any).totalExpenses ?? 0);
  const netSurplus =
    overview.netSurplusOrDeficit !== undefined && overview.netSurplusOrDeficit !== null
      ? overview.netSurplusOrDeficit
      : (totalIncome - totalExpenses);
  const outstandingDues = overview.outstandingDues ?? 0;
  const isDeficit = netSurplus < 0;
  const isZero = netSurplus === 0 && totalIncome === 0 && totalExpenses === 0;

  const activeRunway = runway || overview.runway;
  const isSelfSustaining = activeRunway?.isSelfSustaining ?? (activeRunway && activeRunway.netMonthlyBurn <= 0);
  const runwayMonths = activeRunway?.runwayMonths;
  const grossRunwayMonths = activeRunway?.grossRunwayMonths;

  // Exact numeric months calculation (e.g. 0.02, 0.4, 2, 3)
  const rawMonths =
    grossRunwayMonths !== null && grossRunwayMonths !== undefined
      ? grossRunwayMonths
      : runwayMonths !== null && runwayMonths !== undefined
      ? runwayMonths
      : activeRunway && activeRunway.averageMonthlyExpenses > 0
      ? (activeRunway.remainingBalance / activeRunway.averageMonthlyExpenses)
      : totalExpenses > 0
      ? (netSurplus / totalExpenses)
      : 0;

  const formattedMonths =
    rawMonths >= 10
      ? String(Math.round(rawMonths))
      : rawMonths >= 1
      ? String(Math.round(rawMonths * 10) / 10)
      : rawMonths >= 0.1
      ? String(Math.round(rawMonths * 10) / 10)
      : rawMonths > 0
      ? String(Math.round(rawMonths * 100) / 100)
      : '0';

  const status = isDeficit
    ? { label: 'Deficit', bg: 'bg-rose-500/10', fg: 'text-rose-700 dark:text-rose-300' }
    : isZero
    ? { label: 'No activity', bg: 'bg-muted', fg: 'text-muted-foreground' }
    : { label: 'Surplus', bg: 'bg-emerald-500/10', fg: 'text-emerald-700 dark:text-emerald-300' };

  const balanceSentence = isZero
    ? 'Nothing was collected or spent in this period.'
    : isDeficit
    ? `${formatINR(Math.abs(netSurplus))} more went out than came in.`
    : 'More money came in than went out.';

  const runwaySentence = isSelfSustaining
    ? 'Collections cover your spending, so the balance is not running down.'
    : `The balance covers about ${formattedMonths} ${Number(formattedMonths) === 1 ? 'month' : 'months'} of expenses.`;

  const pendingPayout = overview.outstandingVendorLiabilities > 0 && (overview.reconciledExpensePayments ?? 0) === 0;

  return (
    <View className="mb-4">
      {/* Balance + how long it lasts */}
      <View className={CARD_CLASS}>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className={`me-3 h-9 w-9 items-center justify-center rounded-xl ${TONE_ICON[isDeficit ? 'bad' : 'primary'].bg}`}>
              <Icon as={isDeficit ? TrendingDown : Wallet} size={18} className={TONE_ICON[isDeficit ? 'bad' : 'primary'].fg} />
            </View>
            <Text className="text-base font-semibold text-foreground">Balance</Text>
          </View>
          <View className={`rounded-full px-2.5 py-1 ${status.bg}`}>
            <Text className={`text-xs font-semibold ${status.fg}`}>{status.label}</Text>
          </View>
        </View>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className={`mt-3 text-4xl font-bold tracking-tight ${isDeficit ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}`}>
          {formatINR(netSurplus)}
        </Text>
        <Text className="mt-1 text-xs text-muted-foreground">{balanceSentence}</Text>

        <View className="my-4 h-px bg-border/60" />

        <View className="mb-2 flex-row items-baseline justify-between">
          <Text className="text-sm font-semibold text-foreground">How long it lasts</Text>
          <Text className="text-sm font-bold text-foreground">
            {isSelfSustaining ? 'Stable' : `${formattedMonths} ${Number(formattedMonths) === 1 ? 'month' : 'months'}`}
          </Text>
        </View>
        <RunwayBar months={isSelfSustaining ? RUNWAY_MAX_MONTHS : Number(rawMonths) || 0} />
        <Text className="mt-2 text-xs text-muted-foreground">{runwaySentence}</Text>
        {onOpenSimulator ? (
          <Pressable onPress={onOpenSimulator} hitSlop={8} className="mt-3 flex-row items-center self-start" accessibilityRole="button" accessibilityLabel="Plan ahead: see how changes affect the balance">
            <Text className="text-xs font-semibold text-primary">Plan ahead</Text>
            <Icon as={ChevronRight} size={14} className="text-primary" />
          </Pressable>
        ) : null}
      </View>

      {/* Money in | Money out */}
      <View className="mb-4 flex-row gap-3">
        <Tile label="Collections" value={formatINR(totalIncome)} hint="Money received" icon={ArrowDownLeft} tone="good" onPress={onViewInflows} />
        <Tile
          label="Expenses"
          value={formatINR(totalExpenses)}
          hint={pendingPayout ? 'Payout pending' : 'Money spent'}
          hintClass={pendingPayout ? 'text-amber-600 dark:text-amber-400' : undefined}
          icon={ArrowUpRight}
          tone="bad"
          onPress={onViewOutflows}
        />
      </View>

      {/* Still to collect */}
      <View className={`${CARD_CLASS} mb-0 flex-row items-center`}>
        <View className={`me-3 h-9 w-9 items-center justify-center rounded-xl ${TONE_ICON.watch.bg}`}>
          <Icon as={AlertCircle} size={18} className={TONE_ICON.watch.fg} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground">Still to collect</Text>
          <Text className="text-xs text-muted-foreground">Unpaid bills from residents, all periods</Text>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit className="ms-2 text-lg font-bold text-foreground">
          {formatINR(outstandingDues)}
        </Text>
      </View>
    </View>
  );
};

export default FinancialSummaryCards;
