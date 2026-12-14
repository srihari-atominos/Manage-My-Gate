import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, ScrollView, Pressable, Animated } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BarChart3, TrendingUp, TrendingDown, ChevronLeft } from 'lucide-react-native';
import { useTheme } from '@/lib/theme/useTheme';
import { type TimeSeriesPoint } from '../types';
import { formatINR } from '../utils/financeFormatters';

export type ChartTimeframe = 'daily' | 'monthly' | 'yearly' | 'all';

interface IncomeExpenseChartProps {
  data: TimeSeriesPoint[];
  dailyData?: TimeSeriesPoint[];
  monthlyData?: TimeSeriesPoint[];
  yearlyData?: TimeSeriesPoint[];
  allData?: TimeSeriesPoint[];
  initialGrouping?: ChartTimeframe;
  onGroupingChange?: (grouping: ChartTimeframe) => void;
}

const CHART_HEIGHT = 92; // Target bar height in pixels

/**
 * Aggregates raw time series points dynamically by daily, monthly, yearly, or all
 * and strictly sorts in chronological order (oldest to newest)
 */
export const aggregateTimeSeries = (
  rawPoints: TimeSeriesPoint[],
  grouping: ChartTimeframe
): TimeSeriesPoint[] => {
  if (!rawPoints || rawPoints.length === 0) return [];

  // Sort raw points by periodKey ascending (oldest first)
  const sortedRaw = [...rawPoints].sort((a, b) =>
    (a.periodKey || '').localeCompare(b.periodKey || '')
  );

  if (grouping === 'all') {
    return sortedRaw.map((p) => {
      let label = p.label;
      if (p.periodKey && p.periodKey.length === 7 && p.periodKey.includes('-')) {
        const [y, m] = p.periodKey.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, 1);
        if (!isNaN(dateObj.getTime())) {
          label = dateObj.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        }
      }
      return { ...p, label };
    });
  }

  if (grouping === 'daily') {
    return sortedRaw.map((p) => {
      let label = p.label;
      if (p.periodKey && p.periodKey.length === 10) {
        const [y, m, d] = p.periodKey.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
        if (!isNaN(dateObj.getTime())) {
          label = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        }
      }
      return { ...p, label };
    });
  }

  if (grouping === 'monthly') {
    const map = new Map<string, { income: number; expense: number; label: string }>();

    for (const point of sortedRaw) {
      const monthKey = point.periodKey ? point.periodKey.substring(0, 7) : point.label;
      let monthLabel = point.label;

      if (monthKey.length === 7 && monthKey.includes('-')) {
        const [y, m] = monthKey.split('-');
        const dateObj = new Date(Number(y), Number(m) - 1, 1);
        if (!isNaN(dateObj.getTime())) {
          monthLabel = dateObj.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        }
      }

      const existing = map.get(monthKey) || { income: 0, expense: 0, label: monthLabel };
      existing.income += Number(point.income || 0);
      existing.expense += Number(point.expense || 0);
      map.set(monthKey, existing);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodKey, val]) => ({
        periodKey,
        label: val.label,
        income: Math.round(val.income),
        expense: Math.round(val.expense),
        netSurplus: Math.round(val.income - val.expense),
      }));
  }

  if (grouping === 'yearly') {
    const map = new Map<string, { income: number; expense: number; label: string }>();

    for (const point of sortedRaw) {
      const yearKey = point.periodKey ? point.periodKey.substring(0, 4) : '2026';
      const existing = map.get(yearKey) || { income: 0, expense: 0, label: yearKey };
      existing.income += Number(point.income || 0);
      existing.expense += Number(point.expense || 0);
      map.set(yearKey, existing);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodKey, val]) => ({
        periodKey,
        label: val.label,
        income: Math.round(val.income),
        expense: Math.round(val.expense),
        netSurplus: Math.round(val.income - val.expense),
      }));
  }

  return sortedRaw;
};

export const IncomeExpenseChart: React.FC<IncomeExpenseChartProps> = ({
  data,
  dailyData,
  monthlyData,
  yearlyData,
  allData,
  initialGrouping = 'daily',
  onGroupingChange,
}) => {
  const { colors } = useTheme();
  const [activeGrouping, setActiveGrouping] = useState<ChartTimeframe>(initialGrouping);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Dynamic series selection per timeframe
  const rawCurrentSeries = useMemo(() => {
    if (activeGrouping === 'daily') {
      return dailyData && dailyData.length > 0 ? dailyData : data;
    }
    if (activeGrouping === 'monthly') {
      if (monthlyData && monthlyData.length > 0) return monthlyData;
      return data;
    }
    if (activeGrouping === 'yearly') {
      if (yearlyData && yearlyData.length > 0) return yearlyData;
      if (monthlyData && monthlyData.length > 0) return monthlyData;
      return data;
    }
    if (activeGrouping === 'all') {
      if (allData && allData.length > 0) return allData;
      if (monthlyData && monthlyData.length > 0) return monthlyData;
      return data;
    }
    return data;
  }, [activeGrouping, data, dailyData, monthlyData, yearlyData, allData]);

  // Grouped dataset according to active timeframe
  const displayData = useMemo(
    () => aggregateTimeSeries(rawCurrentSeries, activeGrouping),
    [rawCurrentSeries, activeGrouping]
  );

  // Horizontal ScrollView ref for auto-positioning at the latest date
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isInitialScrollDone = useRef(false);

  // Smooth bar-growth entrance animation
  const animProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    animProgress.setValue(0);
    Animated.timing(animProgress, {
      toValue: 1,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [displayData, animProgress]);

  // Auto-select latest data point
  useEffect(() => {
    if (displayData && displayData.length > 0) {
      const lastActive = [...displayData].reverse().find((d) => d.income > 0 || d.expense > 0);
      setSelectedKey(lastActive?.periodKey || displayData[displayData.length - 1].periodKey);
    } else {
      setSelectedKey(null);
    }
  }, [displayData]);

  // When timeframe or data changes, scroll to the latest point on the right
  const handleContentSizeChange = () => {
    if (displayData.length > 4) {
      scrollViewRef.current?.scrollToEnd({ animated: isInitialScrollDone.current });
      isInitialScrollDone.current = true;
    }
  };

  const handleGroupingChange = (grouping: ChartTimeframe) => {
    setActiveGrouping(grouping);
    isInitialScrollDone.current = false;
    if (onGroupingChange) {
      onGroupingChange(grouping);
    }
  };

  const maxVal = Math.max(
    ...displayData.map((d) => Math.max(Number(d.income || 0), Number(d.expense || 0))),
    1000 // Fallback ceiling to avoid division by zero
  );

  const activePoint = displayData.find((d) => d.periodKey === selectedKey) || null;
  const isScrollable = displayData.length > 4;

  // Responsive column dimensions adapted for phone viewports
  const isCompactLayout = displayData.length <= 4;
  const columnWidth = isCompactLayout ? 18 : displayData.length <= 8 ? 15 : 12;
  const itemMinWidth = isCompactLayout ? 76 : displayData.length <= 8 ? 68 : 64;
  const baselineWidth = isCompactLayout ? 42 : displayData.length <= 8 ? 34 : 26;

  return (
    <View className="mb-6 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
      {/* ── 1. Header ── */}
      <View className="mb-2 flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          <Icon as={BarChart3} size={20} className="text-primary" />
        </View>
        <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          Cash Flow Trend
        </Text>
      </View>

      {/* Legend */}
      <View className="mb-4 flex-row items-center gap-4">
        <View className="flex-row items-center gap-2">
          <View className="h-2.5 w-2.5 rounded-sm bg-success" />
          <Text className="text-xs font-medium text-muted-foreground">Collections</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="h-2.5 w-2.5 rounded-sm bg-muted-foreground" />
          <Text className="text-xs font-medium text-muted-foreground">Expenses</Text>
        </View>
      </View>

      {/* ── 2. Timeframe Selector Tabs (Daily, Monthly, Yearly, All) ── */}
      <View className="mb-4 flex-row items-center justify-between rounded-full bg-muted p-1">
        {(['daily', 'monthly', 'yearly', 'all'] as const).map((mode) => {
          const isActive = activeGrouping === mode;
          const label =
            mode === 'daily'
              ? 'Daily'
              : mode === 'monthly'
              ? 'Monthly'
              : mode === 'yearly'
              ? 'Yearly'
              : 'All';

          return (
            <Pressable
              key={mode}
              onPress={() => handleGroupingChange(mode)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`View ${label} Cash Flow Trend`}
              className={`min-h-touch flex-1 items-center justify-center rounded-lg ${
                isActive ? 'bg-card shadow-xs' : 'active:opacity-70'
              }`}>
              <Text
                numberOfLines={1}
                className={`text-xs ${
                  isActive ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground'
                }`}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ── 3. Inspection Banner ── */}
      {activePoint ? (
        <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-3 py-3">
          <View className="min-w-0 shrink flex-row flex-wrap items-center gap-2">
            <Text className="text-xs font-bold text-foreground">
              {activePoint.label}
            </Text>
            <View className="h-3 w-px bg-border" />
            <View className="flex-row items-center gap-1">
              <View className="h-1.5 w-1.5 rounded-full bg-success" />
              <Text className="text-xs font-semibold text-success">
                {formatINR(activePoint.income)}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <View className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              <Text className="text-xs font-semibold text-foreground">
                {formatINR(activePoint.expense)}
              </Text>
            </View>
          </View>

          {/* Net Pill */}
          <View
            className={`flex-row items-center gap-1 rounded-full px-2 py-0.5 ${
              activePoint.netSurplus >= 0 ? 'bg-success-soft' : 'bg-danger-soft'
            }`}>
            <Icon
              as={activePoint.netSurplus >= 0 ? TrendingUp : TrendingDown}
              size={12}
              className={activePoint.netSurplus >= 0 ? 'text-success' : 'text-danger'}
            />
            <Text
              className={`text-2xs font-bold ${
                activePoint.netSurplus >= 0 ? 'text-success' : 'text-danger'
              }`}>
              {formatINR(activePoint.netSurplus)}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Side-Scroll Notice if list has many items */}
      {isScrollable && (
        <View className="mb-1 flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-1">
            <Icon as={ChevronLeft} size={12} className="text-muted-foreground" />
            <Text numberOfLines={1} className="flex-1 text-2xs font-medium text-muted-foreground">
              Swipe left to view earlier {activeGrouping === 'daily' ? 'days' : activeGrouping === 'monthly' ? 'months' : 'years'}
            </Text>
          </View>
          <Text className="text-2xs font-medium text-muted-foreground">
            {displayData.length} records
          </Text>
        </View>
      )}

      {/* ── 4. Chart Visual Area with Horizontal Side-Scroll ── */}
      {displayData.length === 0 ? (
        <View className="items-center justify-center rounded-xl bg-muted px-4 py-8">
          <Text className="text-center text-sm font-medium text-muted-foreground">
            No cash flow records available for this timeframe.
          </Text>
        </View>
      ) : (
        <View className="relative pt-1">
          {/* Background guide gridlines */}
          <View
            pointerEvents="none"
            style={{ height: CHART_HEIGHT }}
            className="absolute left-0 right-0 top-1 justify-between">
            <View className="w-full flex-row justify-end border-b border-dashed border-border pe-1">
              <Text className="text-2xs text-muted-foreground">{formatINR(maxVal)}</Text>
            </View>
            <View className="w-full flex-row justify-end border-b border-dashed border-border pe-1">
              <Text className="text-2xs text-muted-foreground">{formatINR(Math.round(maxVal / 2))}</Text>
            </View>
            <View className="w-full border-b border-border" />
          </View>

          <ScrollView
            ref={scrollViewRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={handleContentSizeChange}
            contentContainerStyle={{
              paddingHorizontal: 8,
              minWidth: '100%',
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: isCompactLayout ? 'space-around' : 'flex-start',
            }}>
            {displayData.map((point) => {
              const isSelected = point.periodKey === selectedKey;

              // Compute exact pixel heights
              const rawIncome = Number(point.income || 0);
              const rawExpense = Number(point.expense || 0);

              const targetIncomeHeight =
                rawIncome > 0
                  ? Math.max(8, Math.min(CHART_HEIGHT, Math.round((rawIncome / maxVal) * CHART_HEIGHT)))
                  : 4; // subtle baseline cap

              const targetExpenseHeight =
                rawExpense > 0
                  ? Math.max(8, Math.min(CHART_HEIGHT, Math.round((rawExpense / maxVal) * CHART_HEIGHT)))
                  : 4; // subtle baseline cap

              // Animated height interpolation for smooth growth
              const incomeAnimatedHeight = animProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [4, targetIncomeHeight],
              });

              const expenseAnimatedHeight = animProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [4, targetExpenseHeight],
              });

              return (
                <Pressable
                  key={point.periodKey}
                  onPress={() => setSelectedKey(point.periodKey)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${point.label}: Collections ${formatINR(rawIncome)}, Expenses ${formatINR(rawExpense)}`}
                  style={{ minWidth: itemMinWidth }}
                  className="items-center px-1 active:opacity-80 min-h-[2.75rem] justify-center">
                  {/* Paired columns */}
                  <View
                    style={{ height: CHART_HEIGHT }}
                    className="w-full flex-row items-end justify-center gap-2">
                    {/* Income column (Collections) */}
                    <Animated.View
                      style={{
                        height: incomeAnimatedHeight,
                        width: columnWidth,
                        backgroundColor: colors.success,
                        borderTopLeftRadius: 4,
                        borderTopRightRadius: 4,
                        opacity: isSelected ? 1 : 0.75,
                      }}
                    />

                    {/* Expense column */}
                    <Animated.View
                      style={{
                        height: expenseAnimatedHeight,
                        width: columnWidth,
                        backgroundColor: colors.mutedForeground,
                        borderTopLeftRadius: 4,
                        borderTopRightRadius: 4,
                        opacity: isSelected ? 1 : 0.75,
                      }}
                    />
                  </View>

                  {/* Baseline marker */}
                  <View
                    style={{ width: baselineWidth }}
                    className={`mt-1 h-1 rounded-full ${isSelected ? 'bg-foreground' : 'bg-border'}`}
                  />

                  {/* Period Date Label with Selection Pill */}
                  <View className={`mt-2 rounded-md px-2 py-0.5 ${isSelected ? 'bg-foreground' : ''}`}>
                    <Text
                      className={`text-center text-2xs ${
                        isSelected ? 'font-bold text-background' : 'font-medium text-muted-foreground'
                      }`}
                      numberOfLines={1}>
                      {point.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

export default IncomeExpenseChart;
