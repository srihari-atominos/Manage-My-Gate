import React from 'react';
import { View } from 'react-native';
import { Card } from '@/components/common/Card';
import { Text } from '@/components/ui/text';
import { ProgressBar } from '@/components/common/ProgressBar';
import { Icon } from '@/components/ui/icon';
import { Layers } from 'lucide-react-native';
import { type ExpenseBreakdownItem } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface ExpenseBreakdownCardProps {
  breakdown: ExpenseBreakdownItem[];
  totalExpenses: number;
}

// Data palette: each colour encodes a category, so it stays literal.
const CATEGORY_COLORS = [
  'bg-amber-500',
  'bg-indigo-500',
  'bg-teal-500',
  'bg-sky-500',
  'bg-purple-500',
  'bg-rose-500',
  'bg-orange-500',
];

export const ExpenseBreakdownCard: React.FC<ExpenseBreakdownCardProps> = ({
  breakdown,
  totalExpenses,
}) => {
  const hasItems = Array.isArray(breakdown) && breakdown.length > 0;

  return (
    <Card className="mb-6 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      <View className="mb-4 flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft">
            <Icon as={Layers} size={20} className="text-danger" />
          </View>
          <View className="min-w-0 flex-1">
            <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>
              Disbursements
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              Expense categorization
            </Text>
          </View>
        </View>
        <View className="shrink-0 rounded-full bg-danger-soft px-3 py-1">
          <Text className="text-xs font-bold text-danger">
            {formatINR(totalExpenses)}
          </Text>
        </View>
      </View>

      {!hasItems ? (
        <View className="items-center justify-center rounded-xl bg-muted px-4 py-8">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            No disbursements recorded for this period.
          </Text>
        </View>
      ) : (
        <View>
          {breakdown.map((item, index) => {
            const colorClass = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
            return (
              <View key={item.category} className={`gap-2 py-3 ${index < breakdown.length - 1 ? 'border-b border-border' : ''}`}>
                <View className="flex-row justify-between items-center">
                  <Text
                    className="me-2 min-w-0 flex-1 text-sm font-medium text-foreground"
                    numberOfLines={1}>
                    {item.category}
                  </Text>
                  <View className="flex-row items-center gap-1.5 shrink-0">
                    <Text className="text-sm font-semibold text-danger">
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
                  color={colorClass}
                />
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
};

export default ExpenseBreakdownCard;
