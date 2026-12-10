import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Icon } from '@/components/ui/icon';
import {
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
} from 'lucide-react-native';
import { type NormalizedTransaction } from '../types';
import { formatINR } from '../utils/financeFormatters';
import { FinanceCard, EmptyNote } from './FinanceCard';

/** Short, plain status words instead of system codes. */
export const friendlyStatus = (status?: string | null): string => {
  switch (status) {
    case 'SUCCESS':
    case 'PAID':
      return 'Paid';
    case 'RECONCILED':
      return 'Verified';
    case 'RECORDED':
    case 'PENDING':
    case undefined:
    case null:
    case '':
      return 'Being checked';
    case 'FAILED':
      return 'Failed';
    case 'REFUNDED':
      return 'Refunded';
    default:
      return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
  }
};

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
    <FinanceCard title="Recent activity" subtitle="Latest payments in and out" icon={Receipt} actionLabel="See all" onAction={onViewAllPress}>
      {/* Transaction List */}
      {displayTransactions.length === 0 ? (
        <EmptyNote text="No payments in this period yet." />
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
                className={`py-3 flex-row items-center justify-between ${
                  !isLast ? 'border-b border-border/40' : ''
                }`}>
                {/* Left: Circular Avatar Icon & Details */}
                <View className="flex-row items-center flex-1 min-w-0 pe-2">
                  <View
                    className={`w-9 h-9 rounded-xl items-center justify-center shrink-0 me-3 ${
                      isRefund
                        ? 'bg-amber-500/10'
                        : isIncome
                        ? 'bg-emerald-500/10'
                        : 'bg-slate-500/10'
                    }`}>
                    <Icon
                      as={isRefund ? RotateCcw : isIncome ? ArrowDownLeft : ArrowUpRight}
                      size={14}
                      className={
                        isRefund
                          ? 'text-amber-600 dark:text-amber-400'
                          : isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }
                    />
                  </View>

                  <View className="flex-1 min-w-0">
                    <Text
                      className="text-sm text-foreground"
                      numberOfLines={1}>
                      {tx.description || (isIncome ? 'Payment Receipt' : 'Expense Payment')}
                    </Text>

                    <View className="flex-row items-center flex-wrap gap-1.5 mt-0.5">
                      <Text className="text-xs text-muted-foreground">{dateStr}</Text>
                      
                    </View>
                  </View>
                </View>

                {/* Right: Amount & Status Badge */}
                <View className="items-end shrink-0 ps-1 max-w-[42%] gap-0.5">
                  <Text
                    numberOfLines={1}
                    className={`text-sm font-semibold ${
                      isRefund
                        ? 'text-amber-700 dark:text-amber-400'
                        : isIncome && !isNegative
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-foreground'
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
                    label={friendlyStatus(tx.status)}
                    size="sm"
                    className="px-2 rounded-full"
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

export default RecentTransactionsCard;
