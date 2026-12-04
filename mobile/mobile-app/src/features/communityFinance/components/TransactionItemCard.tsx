import React from 'react';
import { View, Pressable } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import {
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Receipt,
} from 'lucide-react-native';
import { type NormalizedTransaction } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface TransactionItemCardProps {
  transaction: NormalizedTransaction;
  onPress: () => void;
}

export const TransactionItemCard: React.FC<TransactionItemCardProps> = ({
  transaction,
  onPress,
}) => {
  const isIncome = transaction.type === 'income';
  const isRefund =
    transaction.amount < 0 ||
    (transaction.description && transaction.description.toLowerCase().includes('refund'));
  const isNegative = transaction.amount < 0;

  // Format date safely
  const formattedDate = transaction.date
    ? new Date(transaction.date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Date not available';

  // Determine status badge variant
  let statusVariant: StatusVariant = 'neutral';
  const upperStatus = (transaction.status || '').toUpperCase();
  if (upperStatus === 'SUCCESS' || upperStatus === 'PAID' || upperStatus === 'RECONCILED') {
    statusVariant = 'success';
  } else if (upperStatus === 'PENDING' || upperStatus === 'VERIFICATION_PENDING' || upperStatus === 'RECORDED') {
    statusVariant = 'warning';
  } else if (upperStatus === 'FAILED' || upperStatus === 'VOIDED' || upperStatus === 'UNPAID') {
    statusVariant = 'danger';
  } else if (upperStatus === 'REFUNDED') {
    statusVariant = 'critical';
  }

  // Format amount with appropriate sign
  let displayAmount: string;
  if (isIncome && !isNegative) {
    displayAmount = `+${formatINR(transaction.amount)}`;
  } else {
    displayAmount = isNegative ? formatINR(transaction.amount) : `-${formatINR(transaction.amount)}`;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Transaction ${transaction.description || 'Details'}, ${displayAmount}`}
      className="mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs active:bg-muted">
      <View className="flex-row items-center justify-between">
        {/* Left: icon tile + identity */}
        <View className="me-2 min-w-0 flex-1 flex-row items-center">
          <View
            className={`me-3 h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              isRefund ? 'bg-warning-soft' : isIncome ? 'bg-success-soft' : 'bg-danger-soft'
            }`}>
            <Icon
              as={isRefund ? RotateCcw : isIncome ? ArrowDownLeft : ArrowUpRight}
              size={20}
              className={isRefund ? 'text-warning' : isIncome ? 'text-success' : 'text-danger'}
            />
          </View>

          {/* Description & Metadata */}
          <View className="min-w-0 flex-1">
            <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
              {transaction.description || (isIncome ? 'Payment Receipt' : 'Expense Payment')}
            </Text>

            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
              {formattedDate}
            </Text>

            {transaction.receiptNumber ? (
              <View className="mt-2 flex-row items-center gap-1 self-start rounded-md bg-muted px-2 py-0.5">
                <Icon as={Receipt} size={12} className="shrink-0 text-muted-foreground" />
                <Text className="shrink text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                  {transaction.receiptNumber}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Right: Amount & Status Badge */}
        <View className="max-w-[46%] shrink-0 items-end gap-1.5">
          <Text
            numberOfLines={1}
            className={`text-base font-semibold ${
              isRefund ? 'text-warning' : isIncome && !isNegative ? 'text-success' : 'text-danger'
            }`}>
            {displayAmount}
          </Text>

          <StatusBadge
            variant={statusVariant}
            label={transaction.status === 'RECONCILED' ? 'VERIFIED' : (transaction.status === 'RECORDED' || !transaction.status ? 'VERIFICATION PENDING' : transaction.status)}
            size="sm"
          />
        </View>
      </View>
    </Pressable>
  );
};

export default TransactionItemCard;
