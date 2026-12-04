import React from 'react';
import { View, ScrollView } from 'react-native';
import { Card } from '@/components/common/Card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { TrendingUp } from 'lucide-react-native';
import { type TimeSeriesPoint } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface SurplusTrendChartProps {
  data: TimeSeriesPoint[];
}

export const SurplusTrendChart: React.FC<SurplusTrendChartProps> = ({ data }) => {
  const maxAbs = Math.max(...data.map((d) => Math.abs(Number(d.netSurplus || 0))), 1);

  return (
    <Card className="mb-6 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success-soft">
            <Icon as={TrendingUp} size={20} className="text-success" />
          </View>
          <View className="min-w-0 flex-1">
            <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">Surplus & Deficit Trajectory</Text>
            <Text className="text-2xs font-medium text-muted-foreground">Net Period Cash Variance</Text>
          </View>
        </View>

        <View className="shrink-0 flex-row items-center gap-3">
          <View className="flex-row items-center gap-1.5">
            <View className="size-2 rounded-full bg-success" />
            <Text className="text-2xs font-semibold text-muted-foreground">Surplus</Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="size-2 rounded-full bg-danger" />
            <Text className="text-2xs font-semibold text-muted-foreground">Deficit</Text>
          </View>
        </View>
      </View>

      {data.length === 0 ? (
        <View className="items-center justify-center rounded-xl bg-muted px-4 py-10">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            No net cash movement recorded for this period.
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 4 }}
          className="flex-row">
          <View className="flex-row items-end gap-3 min-w-full justify-around pt-2 pb-1">
            {data.map((point) => {
              const isNegative = point.netSurplus < 0;
              const barHeight = Math.min(100, Math.max(8, (Math.abs(point.netSurplus) / maxAbs) * 100));

              return (
                <View key={point.periodKey} className="items-center px-2 min-w-[72px]">
                  {/* Floating Metric on Top */}
                  <Text
                    className={`mb-1 text-2xs font-semibold ${isNegative ? 'text-danger' : 'text-success'}`}
                    numberOfLines={1}>
                    {formatINR(point.netSurplus)}
                  </Text>

                  {/* Vertical Container */}
                  <View className="h-28 w-5 justify-end items-center overflow-hidden rounded-full bg-muted p-0.5">
                    <View
                      className={`w-full rounded-full ${isNegative ? 'bg-danger' : 'bg-success'}`}
                      style={{ height: `${barHeight}%` }}
                      accessibilityLabel={`${point.label}: ${formatINR(point.netSurplus)}`}
                    />
                  </View>

                  {/* Divider line */}
                  <View className="my-1.5 h-px w-full bg-border" />

                  {/* Period Label */}
                  <Text
                    className="text-center text-2xs font-medium text-muted-foreground"
                    numberOfLines={1}>
                    {point.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </Card>
  );
};

export default SurplusTrendChart;
