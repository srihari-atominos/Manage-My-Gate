import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Icon } from '@/components/ui/icon';
import {
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  RotateCcw,
  Clock,
} from 'lucide-react-native';
import { type NormalizedTransaction } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface RecentTransactionsCardProps {
  transactions: NormalizedTransaction[];
  onViewAllPress: () => void;
}

export const RecentTransactionsCard: React.FC<RecentTransactionsCardProps> = ({
  transactions,
  onViewAllPress,
}) => {
  // Enforce strict 3-item preview limit per Mobile Rule V.1
  const displayTransactions = Array.isArray(transactions) ? transactions.slice(0, 3) : [];

  return (
    <View className="mb-6 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Header Row */}
      <View className="mb-1 flex-row items-center justify-between">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <Icon as={Receipt} size={20} className="text-primary" />
          </View>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
            Recent Activity
          </Text>
        </View>

        {/* View All Header Link */}
        <Pressable
          onPress={onViewAllPress}
          className="min-h-touch flex-row items-center gap-1 ps-3 active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel="View All Financial Transactions">
          <Text className="text-xs font-bold text-primary-ink">View All</Text>
          <Icon as={ChevronRight} size={14} className="text-primary-ink" />
        </Pressable>
      </View>

      {/* Transaction List */}
      {displayTransactions.length === 0 ? (
        <View className="mt-2 items-center justify-center rounded-xl bg-muted px-4 py-6">
          <Icon as={Clock} size={20} className="mb-1.5 text-muted-foreground" />
          <Text className="text-center text-xs font-medium text-muted-foreground">
            No transactions recorded for this selected period.
          </Text>
        </View>
      ) : (
        <View>
          {displayTransactions.map((tx, index) => {
            const isIncome = tx.type === 'income';
            const isNegative = tx.amount < 0;
            const isRefund =
              isNegative ||
              (tx.description && tx.description.toLowerCase().includes('refund'));

            const dateStr = tx.date
              ? new Date(tx.date).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Unknown Date';

            const displayAmount =
              isIncome && !isNegative
                ? `+${formatINR(tx.amount)}`
                : isNegative
                ? formatINR(tx.amount)
                : `-${formatINR(tx.amount)}`;

            const isLast = index === displayTransactions.length - 1;

            return (
              <View
                key={tx.id}
                className={`flex-row items-center justify-between py-3 ${
                  !isLast ? 'border-b border-border' : ''
                }`}>
                {/* Left: Circular Avatar Icon & Details */}
                <View className="flex-row items-center flex-1 min-w-0 pe-2">
                  <View
                    className={`me-3 h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isRefund ? 'bg-warning-soft' : isIncome ? 'bg-success-soft' : 'bg-danger-soft'
                    }`}>
                    <Icon
                      as={isRefund ? RotateCcw : isIncome ? ArrowDownLeft : ArrowUpRight}
                      size={18}
                      className={isRefund ? 'text-warning' : isIncome ? 'text-success' : 'text-danger'}
                    />
                  </View>

                  <View className="flex-1 min-w-0">
                    <Text
                      className="text-sm font-semibold text-foreground"
                      numberOfLines={1}>
                      {tx.description || (isIncome ? 'Payment Receipt' : 'Expense Payment')}
                    </Text>

                    <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{dateStr}</Text>
                  </View>
                </View>

                {/* Right: Amount & Status Badge */}
                <View className="max-w-[46%] shrink-0 items-end gap-1 ps-1">
                  <Text
                    numberOfLines={1}
                    className={`text-sm font-semibold ${
                      isRefund ? 'text-warning' : isIncome && !isNegative ? 'text-success' : 'text-danger'
                    }`}>
                    {displayAmount}
                  </Text>
                  <StatusBadge
                    variant={
                      tx.status === 'SUCCESS' || tx.status === 'PAID' || tx.status === 'RECONCILED'
                        ? 'success'
                        : (tx.status === 'PENDING' || tx.status === 'RECORDED' || !tx.status) ? 'warning'
                        : tx.status === 'FAILED'
                        ? 'danger'
                        : 'neutral'
                    }
                    label={tx.status === 'RECONCILED' ? 'VERIFIED' : (tx.status === 'RECORDED' || !tx.status ? 'VERIFICATION PENDING' : tx.status)}
                    size="sm"
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

export default RecentTransactionsCard;
