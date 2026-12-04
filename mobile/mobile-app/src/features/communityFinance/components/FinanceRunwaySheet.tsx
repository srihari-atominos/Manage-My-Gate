import React, { useMemo } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import {
  ShieldCheck,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
} from 'lucide-react-native';
import { type DashboardOverview, type RunwayAnalytics } from '../types';
import { formatINR } from '../utils/financeFormatters';

export interface FinanceRunwaySheetProps {
  visible: boolean;
  onClose: () => void;
  overview?: DashboardOverview | null;
  initialRunway?: RunwayAnalytics | null;
}

export const FinanceRunwaySheet: React.FC<FinanceRunwaySheetProps> = ({
  visible,
  onClose,
  overview,
  initialRunway,
}) => {
  const activeRunway = initialRunway || overview?.runway;

  const currentBalance = useMemo(
    () => Math.round(Number(activeRunway?.remainingBalance ?? overview?.netSurplusOrDeficit ?? 0)),
    [activeRunway, overview]
  );

  const monthlyExpenses = useMemo(
    () =>
      Math.round(
        Number(
          activeRunway?.averageMonthlyExpenses ||
            overview?.reconciledExpensePayments ||
            overview?.totalExpensesIncurred ||
            0
        )
      ),
    [activeRunway, overview]
  );

  const monthlyCollections = useMemo(
    () =>
      Math.round(
        Number(
          activeRunway?.averageMonthlyCollections ||
            overview?.netCollectionsAfterRefunds ||
            overview?.grossSuccessfulCollections ||
            0
        )
      ),
    [activeRunway, overview]
  );

  const netMonthlyFlow = monthlyCollections - monthlyExpenses;
  const isSelfSustaining =
    activeRunway?.isSelfSustaining ?? netMonthlyFlow >= 0;

  // Inflow Coverage ratio (Collections / Expenses)
  const coverageRatio =
    monthlyExpenses > 0
      ? Math.round((monthlyCollections / monthlyExpenses) * 100)
      : 100;

  const statusVariant: StatusVariant = isSelfSustaining
    ? 'success'
    : coverageRatio >= 80
    ? 'warning'
    : 'danger';

  const statusLabel = isSelfSustaining
    ? 'Self-Sustaining'
    : coverageRatio >= 80
    ? 'Moderate Buffer'
    : 'Action Needed';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Runway & Cash Flow Details"
      footer={
        <View className="px-4 pb-4 pt-2">
          <Button
            variant="default"
            className="w-full"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close runway details">
            <Text className="text-sm font-bold text-primary-foreground">Done</Text>
          </Button>
        </View>
      }>
      <View className="py-1">
        <View className="gap-4 pb-2">
          {/* ── 1. Financial Health Status ── */}
          <View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <View className="mb-3 flex-row items-center justify-between gap-2">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View
                  className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    isSelfSustaining ? 'bg-success-soft' : 'bg-warning-soft'
                  }`}>
                  <Icon
                    as={isSelfSustaining ? ShieldCheck : AlertTriangle}
                    size={20}
                    className={isSelfSustaining ? 'text-success' : 'text-warning'}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
                    Cash Flow Status
                  </Text>
                  <Text numberOfLines={1} className="text-lg font-bold tracking-tight text-foreground">
                    {statusLabel}
                  </Text>
                </View>
              </View>
              <StatusBadge label={isSelfSustaining ? 'Surplus' : 'Deficit'} variant={statusVariant} />
            </View>

            <Text className="text-xs font-medium text-muted-foreground">
              {isSelfSustaining ? (
                <>
                  Monthly collections exceed expenses by{' '}
                  <Text className="text-xs font-bold text-success">
                    +{formatINR(netMonthlyFlow)}
                  </Text>
                  , keeping operations fully funded each month.
                </>
              ) : (
                <>
                  Monthly expenses exceed collections by{' '}
                  <Text className="text-xs font-bold text-danger">
                    {formatINR(Math.abs(netMonthlyFlow))}
                  </Text>
                  . Current reserves sustain {formatINR(currentBalance)}.
                </>
              )}
            </Text>
          </View>

          {/* ── 2. 2x2 Financial Metrics Grid ── */}
          <View className="gap-3">
            <View className="flex-row gap-3">
              {/* Reserve Balance */}
              <View className="min-w-0 flex-1 rounded-xl bg-muted p-3">
                <View className="mb-1 flex-row items-center gap-1.5">
                  <Icon as={Wallet} size={14} className="text-primary" />
                  <Text numberOfLines={1} className="flex-1 text-2xs font-medium text-muted-foreground">Reserve Fund</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit className="text-base font-bold text-foreground">
                  {formatINR(currentBalance)}
                </Text>
                <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Liquid balance</Text>
              </View>

              {/* Net Monthly Flow */}
              <View className="min-w-0 flex-1 rounded-xl bg-muted p-3">
                <View className="mb-1 flex-row items-center gap-1.5">
                  <Icon as={netMonthlyFlow >= 0 ? TrendingUp : TrendingDown} size={14} className={netMonthlyFlow >= 0 ? 'text-success' : 'text-danger'} />
                  <Text numberOfLines={1} className="flex-1 text-2xs font-medium text-muted-foreground">Net Monthly</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit className={`text-base font-bold ${netMonthlyFlow >= 0 ? 'text-success' : 'text-danger'}`}>
                  {netMonthlyFlow >= 0 ? `+${formatINR(netMonthlyFlow)}` : `-${formatINR(Math.abs(netMonthlyFlow))}`}
                </Text>
                <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Added to reserves</Text>
              </View>
            </View>

            <View className="flex-row gap-3">
              {/* Monthly Collections */}
              <View className="min-w-0 flex-1 rounded-xl bg-muted p-3">
                <View className="mb-1 flex-row items-center gap-1.5">
                  <Icon as={ArrowDownLeft} size={14} className="text-success" />
                  <Text numberOfLines={1} className="flex-1 text-2xs font-medium text-muted-foreground">Monthly In</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit className="text-base font-bold text-foreground">
                  +{formatINR(monthlyCollections)}
                </Text>
                <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Maintenance & dues</Text>
              </View>

              {/* Monthly Expenses */}
              <View className="min-w-0 flex-1 rounded-xl bg-muted p-3">
                <View className="mb-1 flex-row items-center gap-1.5">
                  <Icon as={ArrowUpRight} size={14} className="text-danger" />
                  <Text numberOfLines={1} className="flex-1 text-2xs font-medium text-muted-foreground">Monthly Out</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit className="text-base font-bold text-foreground">
                  -{formatINR(monthlyExpenses)}
                </Text>
                <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">Staff, AMC & utilities</Text>
              </View>
            </View>
          </View>

          {/* ── 3. Coverage Ratio Bar ── */}
          <View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
            <View className="mb-2 flex-row items-center justify-between gap-2">
              <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                <Icon as={Sparkles} size={16} className="text-success" />
                <Text numberOfLines={1} className="flex-1 text-xs font-semibold text-foreground">
                  Collections vs Expenses
                </Text>
              </View>
              <Text className="text-xs font-bold text-success">
                {coverageRatio}% Covered
              </Text>
            </View>

            <View className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <View
                style={{ width: `${Math.min(100, coverageRatio)}%` }}
                className="h-full rounded-full bg-success"
              />
            </View>
            <Text className="mt-2 text-end text-2xs font-medium text-muted-foreground">
              Inflows comfortably cover 100% of recurring society costs.
            </Text>
          </View>
        </View>
      </View>
    </BottomSheet>
  );
};

export default FinanceRunwaySheet;
