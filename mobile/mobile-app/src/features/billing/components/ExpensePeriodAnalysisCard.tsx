import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/common/Card';
import { ProgressBar } from '@/components/common/ProgressBar';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  PieChart,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react-native';
import {
  ExpenseSummaryData,
  ExpenseCategoryBreakdown,
} from '../services/expenseService';

interface ExpensePeriodAnalysisCardProps {
  period: string;
  summary: ExpenseSummaryData | null;
  loading?: boolean;
}

const formatCurrency = (value: number | string | null | undefined) =>
  String.fromCharCode(0x20b9) + Number(value || 0).toLocaleString('en-IN');

const categoryColors = [
  'bg-primary',
  'bg-warning',
  'bg-success',
  'bg-info',
  'bg-danger',
  'bg-info',
  'bg-primary',
];

const periodDisplayNames: Record<string, string> = {
  TODAY: 'Today',
  WEEKLY: 'This Week',
  MONTHLY: 'This Month',
  YEARLY: 'This Year',
  ALL_TIME: 'All Time',
};

const periodBenchmarkNames: Record<string, string> = {
  TODAY: 'yesterday',
  WEEKLY: 'last week',
  MONTHLY: 'last month',
  YEARLY: 'last year',
};

export const ExpensePeriodAnalysisCard: React.FC<ExpensePeriodAnalysisCardProps> = ({
  period,
  summary,
  loading = false,
}) => {
  const [expanded, setExpanded] = useState(false);

  const categories: ExpenseCategoryBreakdown[] = summary?.categoryBreakdown || [];
  const totalExpenses = summary?.totalExpenses || 0;
  const comparison = summary?.comparison;
  const periodLabel = periodDisplayNames[period] || 'Selected Period';
  const benchmarkLabel = periodBenchmarkNames[period] || 'prior period';

  // Do not show comparison pill for ALL_TIME as there is no prior period
  const hasComparison = period !== 'ALL_TIME' && comparison && comparison.percentageChange !== null;
  const isUp = comparison?.trendDirection === 'up';
  const isDown = comparison?.trendDirection === 'down';

  // Find top spending category
  const topCategory = categories.length > 0 ? categories[0] : null;

  if (!loading && categories.length === 0 && totalExpenses === 0) {
    return null;
  }

  const displayTitle = period === 'ALL_TIME' ? 'Category Spending' : `${periodLabel} Spending`;

  return (
    <Card className="rounded-2xl bg-card border border-border p-4 shadow-xs">
      {/* Header Row: Whole card header is clickable */}
      <Pressable
        onPress={() => setExpanded(!expanded)}
        accessibilityRole="button"
        accessibilityLabel={expanded ? 'Collapse spending analysis' : 'Expand spending analysis'}
        accessibilityState={{ expanded }}
        className="min-h-touch flex-row items-center justify-between gap-2 active:opacity-80"
      >
        <View className="flex-row items-center gap-3 flex-1 min-w-0">
          <View className="h-11 w-11 rounded-full bg-primary/10 items-center justify-center shrink-0">
            <Icon as={PieChart} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {displayTitle}
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {topCategory && !expanded
                ? `Top: ${topCategory.category}`
                : `${categories.length} ${categories.length === 1 ? 'category' : 'categories'} recorded`}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2 shrink-0">
          {hasComparison && (
            <View
              className={`flex-row items-center gap-1 rounded-full px-2 py-1 ${
                isUp ? 'bg-warning-soft' : isDown ? 'bg-success-soft' : 'bg-muted'
              }`}
            >
              {isUp ? (
                <Icon as={TrendingUp} size={12} className="text-warning" />
              ) : isDown ? (
                <Icon as={TrendingDown} size={12} className="text-success" />
              ) : (
                <Icon as={Minus} size={12} className="text-muted-foreground" />
              )}
              <Text
                className={`text-2xs font-bold ${
                  isUp ? 'text-warning' : isDown ? 'text-success' : 'text-muted-foreground'
                }`}
              >
                {Math.abs(comparison.percentageChange || 0)}%
              </Text>
            </View>
          )}

          <View className="size-8 rounded-full items-center justify-center bg-muted">
            {expanded ? (
              <Icon as={ChevronUp} size={16} className="text-muted-foreground" />
            ) : (
              <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
            )}
          </View>
        </View>
      </Pressable>

      {/* Expanded Breakdown Section */}
      {expanded && (
        <View className="mt-4 pt-4 border-t border-border gap-4">
          {topCategory && totalExpenses > 0 && (
            <View className="flex-row items-center justify-between rounded-xl bg-muted p-3">
              <View className="flex-row items-center gap-2 flex-1 min-w-0">
                <Icon as={Layers} size={14} className="text-primary" />
                <Text className="text-xs text-muted-foreground font-medium">
                  Dominant Spend:
                </Text>
                <Text className="text-xs font-bold text-foreground flex-1 min-w-0" numberOfLines={1}>
                  {topCategory.category}
                </Text>
              </View>
            </View>
          )}

          {/* Category Progress Bars */}
          <View className="gap-3">
            {categories.map((item, index) => {
              const colorClass = categoryColors[index % categoryColors.length];
              return (
                <View key={item.category} className="gap-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2 flex-1 min-w-0">
                      <View className={`size-2.5 rounded-full ${colorClass} shrink-0`} />
                      <Text
                        numberOfLines={1}
                        className="text-xs font-semibold text-foreground flex-1 min-w-0"
                      >
                        {item.category}
                      </Text>
                      <Text className="text-2xs text-muted-foreground shrink-0">
                        ({item.count} {item.count === 1 ? 'bill' : 'bills'})
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1 shrink-0 ps-1">
                      <Text
                        className="text-xs font-semibold text-foreground"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {formatCurrency(item.amount)}
                      </Text>
                    </View>
                  </View>

                  <ProgressBar
                    progress={item.percentage}
                    color={colorClass}
                    className="h-1.5 bg-muted"
                  />
                </View>
              );
            })}
          </View>
        </View>
      )}
    </Card>
  );
};
