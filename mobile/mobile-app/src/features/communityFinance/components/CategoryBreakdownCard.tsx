import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { PieChart, ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { type IncomeBreakdownItem, type ExpenseBreakdownItem } from '../types';
import { formatINR } from '../utils/financeFormatters';
import { FinanceCard, EmptyNote } from './FinanceCard';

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

  const Tab = ({ value, label, count, icon }: { value: 'expense' | 'income'; label: string; count: number; icon: any }) => {
    const on = activeTab === value;
    return (
      <TouchableOpacity
        onPress={() => setActiveTab(value)}
        activeOpacity={0.7}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${label} tab`}
        className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg py-2 ${on ? 'bg-card' : ''}`}>
        <Icon as={icon} size={13} className={on ? (value === 'expense' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400') : 'text-muted-foreground'} />
        <Text className={`text-xs ${on ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
          {label} ({count})
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <FinanceCard
      title={isExpense ? 'Where the money went' : 'Where the money came from'}
      subtitle={`Total ${isExpense ? 'spent' : 'collected'}: ${formatINR(currentTotal)}`}
      icon={PieChart}>
      <View className="mb-2 flex-row rounded-xl bg-muted/50 p-1">
        <Tab value="expense" label="Expenses" count={expenseBreakdown?.length || 0} icon={ArrowUpRight} />
        <Tab value="income" label="Collections" count={incomeBreakdown?.length || 0} icon={ArrowDownLeft} />
      </View>

      {!hasItems ? (
        <EmptyNote text={isExpense ? 'Nothing was spent in this period.' : 'Nothing was collected in this period.'} />
      ) : (
        <View>
          {items.map((item: any, index: number) => {
            const name = item.category || item.source || 'Other';
            const amount = Number(item.amount || 0);
            const percentage = Math.max(0, Math.min(100, Number(item.percentage || 0)));
            const isLast = index === items.length - 1;
            return (
              <View key={`${name}-${index}`} className={`py-3 ${!isLast ? 'border-b border-border/40' : ''}`}>
                <View className="mb-1.5 flex-row items-center justify-between">
                  <Text className="me-2 flex-1 text-sm text-foreground" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text className="text-xs text-muted-foreground">{Math.round(percentage)}%</Text>
                  <Text
                    className={`ms-3 min-w-[72px] text-right text-sm font-semibold ${
                      !isExpense && amount < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                    }`}>
                    {formatINR(amount)}
                  </Text>
                </View>
                <View className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <View
                    style={{ width: `${percentage}%` }}
                    className={`h-full rounded-full ${isExpense ? 'bg-rose-400' : 'bg-emerald-500'}`}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </FinanceCard>
  );
};

export default CategoryBreakdownCard;
