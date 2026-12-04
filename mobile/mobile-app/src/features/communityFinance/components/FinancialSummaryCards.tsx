import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { PressableScale } from '@/lib/theme/motion';
import { palette } from '@/lib/theme/tokens';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingDown,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react-native';
import { type DashboardOverview, type RunwayAnalytics } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface FinancialSummaryCardsProps {
  overview?: DashboardOverview | null;
  runway?: RunwayAnalytics | null;
  onViewInflows?: () => void;
  onViewOutflows?: () => void;
  onOpenSimulator?: () => void;
}

const TILE_CLASS = 'min-h-[124px] rounded-2xl border border-border/60 bg-card p-4 shadow-xs';

/** Metric tile; tappable (with press feedback) when `onPress` is provided. */
const SummaryTile: React.FC<{
  onPress?: () => void;
  accessibilityLabel?: string;
  children: React.ReactNode;
}> = ({ onPress, accessibilityLabel, children }) => {
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        className={TILE_CLASS}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}>
        {children}
      </PressableScale>
    );
  }

  return <View className={TILE_CLASS}>{children}</View>;
};

const RUNWAY_MAX_MONTHS = 12;

/** Progress bar that grows in; full bar = 12+ months of runway. */
const RunwayBar: React.FC<{ months: number }> = ({ months }) => {
  const grow = useRef(new Animated.Value(0)).current;
  const pct = Math.max(0, Math.min(1, months / RUNWAY_MAX_MONTHS));
  // The bar sits on the navy hero in both schemes, so it uses the dark-surface status tones.
  const onNavy = palette.dark;
  const barColor = months >= 6 ? onNavy.success : months >= 3 ? onNavy.warning : onNavy.danger;

  useEffect(() => {
    grow.setValue(0);
    Animated.timing(grow, {
      toValue: pct,
      duration: 900,
      delay: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [grow, pct]);

  return (
    <View>
      <View className="h-2 overflow-hidden rounded-full bg-navy-foreground/15">
        <Animated.View
          style={{
            height: '100%',
            width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            backgroundColor: barColor,
            borderRadius: 999,
          }}
        />
      </View>
      <View className="flex-row justify-between mt-1.5">
        <Text className="text-2xs font-medium text-navy-foreground/70">0</Text>
        <Text className="text-2xs font-medium text-navy-foreground/70">6</Text>
        <Text className="text-2xs font-medium text-navy-foreground/70">12+ months</Text>
      </View>
    </View>
  );
};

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
  const runwayHealth = activeRunway?.runwayHealth;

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

  const exactRunwayText = `${formattedMonths} ${Number(formattedMonths) === 1 ? 'Month' : 'Months'}`;

  const statusVariant: StatusVariant = isDeficit
    ? 'danger'
    : isZero
    ? 'neutral'
    : 'success';

  const statusLabel = isDeficit ? 'Deficit' : isZero ? 'Balanced' : 'Surplus';

  return (
    <View className="mb-6 gap-3">
      {/* ── 1. Net Balance + Runway ── */}
      <View className="rounded-3xl bg-navy p-5 shadow-sm">
        <View className="mb-3 flex-row items-center justify-between">
          <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2.5">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-navy-foreground/10">
              <Icon as={isDeficit ? TrendingDown : Wallet} size={20} className="text-navy-foreground" />
            </View>
            <Text className="text-sm font-semibold text-navy-foreground/80" numberOfLines={1}>
              {isDeficit ? 'Net Deficit' : 'Net Balance'}
            </Text>
          </View>
          <StatusBadge label={statusLabel} variant={statusVariant} className="shrink-0" />
        </View>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className="text-3xl font-extrabold tracking-tight text-navy-foreground">
          {formatINR(netSurplus)}
        </Text>

        {/* Runway strip */}
        <View className="mt-5 rounded-2xl bg-navy-foreground/10 p-4">
          <View className="mb-2 flex-row items-center gap-2">
            <Icon as={ShieldCheck} size={16} className="text-navy-foreground/80" />
            <Text className="text-xs font-semibold text-navy-foreground/80">Runway</Text>
          </View>

          <Text className="mb-3 text-xl font-bold tracking-tight text-navy-foreground">{exactRunwayText}</Text>

          <RunwayBar months={Number(rawMonths) || 0} />

          <Text className="mt-3 text-xs font-medium text-navy-foreground/80">
            {isSelfSustaining
              ? 'Collections exceed expenses'
              : `Funds cover about ${exactRunwayText} of expenses`}
          </Text>
        </View>
      </View>

      {/* ── 2, 3 & 4. Collections | Expenses | Pending Dues ── */}
      <AdaptiveGrid columns={{ phone: 2, tablet: 3, tabletLandscape: 4 }}>
        <SummaryTile onPress={onViewInflows} accessibilityLabel="View Collections Ledger">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-success-soft">
              <Icon as={ArrowDownLeft} size={18} className="text-success" />
            </View>
            <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
          </View>
          <Text className="text-xs font-medium text-muted-foreground">Collections</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {formatINR(totalIncome)}
          </Text>
        </SummaryTile>

        <SummaryTile onPress={onViewOutflows} accessibilityLabel="View Expenses Ledger">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-danger-soft">
              <Icon as={ArrowUpRight} size={18} className="text-danger" />
            </View>
            <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
          </View>
          <Text className="text-xs font-medium text-muted-foreground">Expenses</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {formatINR(totalExpenses)}
          </Text>
          {overview.outstandingVendorLiabilities > 0 && (overview.reconciledExpensePayments ?? 0) === 0 && (
            <Text className="mt-0.5 text-2xs font-medium text-warning">Pending payout</Text>
          )}
        </SummaryTile>

        <SummaryTile>
          <View className="mb-3 h-9 w-9 items-center justify-center rounded-xl bg-warning-soft">
            <Icon as={AlertCircle} size={18} className="text-warning" />
          </View>
          <Text className="text-xs font-medium text-muted-foreground">Pending Dues</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
            {formatINR(outstandingDues)}
          </Text>
          <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Yet to be collected</Text>
        </SummaryTile>
      </AdaptiveGrid>
    </View>
  );
};

export default FinancialSummaryCards;
