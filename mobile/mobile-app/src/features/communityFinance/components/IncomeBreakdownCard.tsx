import React from 'react';
import { View } from 'react-native';
import { Card } from '@/components/common/Card';
import { Text } from '@/components/ui/text';
import { ProgressBar } from '@/components/common/ProgressBar';
import { Icon } from '@/components/ui/icon';
import { Landmark } from 'lucide-react-native';
import { type IncomeBreakdownItem } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface IncomeBreakdownCardProps {
  breakdown: IncomeBreakdownItem[];
  totalIncome: number;
}

export const IncomeBreakdownCard: React.FC<IncomeBreakdownCardProps> = ({
  breakdown,
  totalIncome,
}) => {
  const hasItems = Array.isArray(breakdown) && breakdown.length > 0;

  return (
    <Card className="mb-6 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      <View className="mb-4 flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success-soft">
            <Icon as={Landmark} size={20} className="text-success" />
          </View>
          <View className="min-w-0 flex-1">
            <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>
              Income Sources
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              Revenue distribution
            </Text>
          </View>
        </View>
        <View className="shrink-0 rounded-full bg-success-soft px-3 py-1">
          <Text className="text-xs font-bold text-success">
            {formatINR(totalIncome)}
          </Text>
        </View>
      </View>

      {!hasItems ? (
        <View className="items-center justify-center rounded-xl bg-muted px-4 py-8">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            No income recorded for this period.
          </Text>
        </View>
      ) : (
        <View>
          {breakdown.map((item, index) => {
            const isNegative = item.amount < 0;
            return (
              <View key={item.source} className={`gap-2 py-3 ${index < breakdown.length - 1 ? 'border-b border-border' : ''}`}>
                <View className="flex-row justify-between items-center">
                  <Text
                    className="me-2 min-w-0 flex-1 text-sm font-medium text-foreground"
                    numberOfLines={1}>
                    {item.source}
                  </Text>
                  <View className="flex-row items-center gap-1.5 shrink-0">
                    <Text
                      className={`text-sm font-semibold ${isNegative ? 'text-danger' : 'text-success'}`}>
                      {formatINR(item.amount)}
                    </Text>
                    <View className="rounded-md bg-muted px-1.5 py-0.5">
                      <Text className="text-2xs font-semibold text-muted-foreground">
                        {item.percentage}%
                      </Text>
                    </View>
                  </View>
                </View>
                <ProgressBar
                  progress={Math.max(0, Math.min(100, item.percentage))}
                  color={isNegative ? 'bg-danger' : 'bg-success'}
                />
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
};

export default IncomeBreakdownCard;
