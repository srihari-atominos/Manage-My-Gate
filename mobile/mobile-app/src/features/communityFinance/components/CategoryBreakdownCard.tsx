import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { ProgressBar } from '@/components/common/ProgressBar';
import { Icon } from '@/components/ui/icon';
import { PieChart, ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { type IncomeBreakdownItem, type ExpenseBreakdownItem } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface CategoryBreakdownCardProps {
  incomeBreakdown: IncomeBreakdownItem[];
  expenseBreakdown: ExpenseBreakdownItem[];
  totalIncome: number;
  totalExpenses: number;
}

export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  incomeBreakdown,
  expenseBreakdown,
  totalIncome,
  totalExpenses,
}) => {
  const [activeTab, setActiveTab] = useState<'expense' | 'income'>('expense');

  const isExpense = activeTab === 'expense';
  const currentTotal = isExpense ? totalExpenses : totalIncome;
  const items = isExpense ? expenseBreakdown : incomeBreakdown;
  const hasItems = Array.isArray(items) && items.length > 0;

  return (
    <View className="mb-6 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
      {/* Header */}
      <View className="mb-1 flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          <Icon as={PieChart} size={20} className="text-primary" />
        </View>
        <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          Category Breakdown
        </Text>
      </View>

      {/* Total for Selected Tab */}
      <Text className="mb-4 mt-2 text-xs font-medium text-muted-foreground">
        Total {isExpense ? 'expenses' : 'collections'}:{' '}
        <Text className="text-xs font-bold text-foreground">{formatINR(currentTotal)}</Text>
      </Text>

      {/* Pill Segmented Switch */}
      <View className="mb-3 flex-row rounded-full bg-muted p-1">
        <Pressable
          onPress={() => setActiveTab('expense')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isExpense }}
          accessibilityLabel="Expenses tab"
          className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full px-2 ${
            isExpense ? 'bg-card shadow-xs' : ''
          } active:opacity-70`}>
          <Icon
            as={ArrowUpRight}
            size={14}
            className={isExpense ? 'text-danger' : 'text-muted-foreground'}
          />
          <Text
            numberOfLines={1}
            className={`text-xs ${isExpense ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground'}`}>
            Expenses ({expenseBreakdown?.length || 0})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('income')}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isExpense }}
          accessibilityLabel="Income sources tab"
          className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full px-2 ${
            !isExpense ? 'bg-card shadow-xs' : ''
          } active:opacity-70`}>
          <Icon
            as={ArrowDownLeft}
            size={14}
            className={!isExpense ? 'text-success' : 'text-muted-foreground'}
          />
          <Text
            numberOfLines={1}
            className={`text-xs ${!isExpense ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground'}`}>
            Collections ({incomeBreakdown?.length || 0})
          </Text>
        </Pressable>
      </View>

      {/* Category List */}
      {!hasItems ? (
        <View className="items-center justify-center rounded-xl bg-muted px-4 py-8">
          <Text className="text-center text-sm font-medium text-muted-foreground">
            {isExpense
              ? 'No expense disbursements recorded for this period.'
              : 'No collections recorded for this period.'}
          </Text>
        </View>
      ) : (
        <View>
          {items.map((item: any, index: number) => {
            const name = item.category || item.source || 'Other';
            const amount = Number(item.amount || 0);
            const percentage = Number(item.percentage || 0);
            const isNegative = amount < 0;
            const isLast = index === items.length - 1;

            return (
              <View
                key={`${name}-${index}`}
                className={`py-3 ${!isLast ? 'border-b border-border' : ''}`}>
                <View className="mb-2 flex-row items-center justify-between">
                  <Text
                    className="me-2 min-w-0 flex-1 text-sm font-medium text-foreground"
                    numberOfLines={1}>
                    {name}
                  </Text>
                  <Text
                    className={`shrink-0 text-sm font-semibold ${
                      isExpense
                        ? 'text-foreground'
                        : isNegative
                        ? 'text-danger'
                        : 'text-success'
                    }`}>
                    {formatINR(amount)}
                  </Text>
                </View>
                <ProgressBar
                  progress={Math.max(0, Math.min(100, percentage))}
                  color={isExpense ? 'bg-muted-foreground' : 'bg-success'}
                  className="h-1.5 w-full rounded-full bg-muted"
                  barClassName="rounded-full"
                />
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

export default CategoryBreakdownCard;
