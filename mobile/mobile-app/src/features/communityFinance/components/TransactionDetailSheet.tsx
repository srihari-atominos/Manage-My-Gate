import React from 'react';
import { View } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import {
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react-native';
import { type NormalizedTransaction } from '../types';
import { formatINR } from '../utils/financeFormatters';

interface TransactionDetailSheetProps {
  transaction: NormalizedTransaction | null;
  visible: boolean;
  onClose: () => void;
}

export const TransactionDetailSheet: React.FC<TransactionDetailSheetProps> = ({
  transaction,
  visible,
  onClose,
}) => {
  const router = useRouter();
  if (!transaction) return null;

  const isIncome = transaction.type === 'income';
  const isRefund =
    transaction.amount < 0 ||
    (transaction.description && transaction.description.toLowerCase().includes('refund'));
  const isNegative = transaction.amount < 0;

  const formattedDate = transaction.date
    ? new Date(transaction.date).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Not available';

  const formattedCreatedAt = transaction.createdAt
    ? new Date(transaction.createdAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  const formattedUpdatedAt = transaction.updatedAt
    ? new Date(transaction.updatedAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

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

  let displayAmount: string;
  if (isIncome && !isNegative) {
    displayAmount = `+${formatINR(transaction.amount)}`;
  } else {
    displayAmount = isNegative
      ? formatINR(transaction.amount)
      : `-${formatINR(transaction.amount)}`;
  }

  const accentColorClass = isRefund ? 'bg-warning-soft' : isIncome ? 'bg-success-soft' : 'bg-danger-soft';

  const amountColorClass = isRefund
    ? 'text-warning'
    : isIncome && !isNegative
    ? 'text-success'
    : 'text-danger';

  const iconColorClass = isRefund ? 'text-warning' : isIncome ? 'text-success' : 'text-danger';

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Transaction Details">
      <View className="pb-6 pt-1">
        {/* ── Hero Amount Block ── */}
        <View className="mb-4 items-center rounded-2xl bg-muted px-4 py-6">
          {/* Type icon well */}
          <View className={`mb-3 h-14 w-14 items-center justify-center rounded-full ${accentColorClass}`}>
            <Icon
              as={isRefund ? RotateCcw : isIncome ? ArrowDownLeft : ArrowUpRight}
              size={24}
              className={iconColorClass}
            />
          </View>

          {/* Amount */}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className={`mb-1 text-3xl font-extrabold tracking-tight ${amountColorClass}`}>
            {displayAmount}
          </Text>

          {/* Sub-label */}
          <Text className="mb-3 text-2xs font-medium text-muted-foreground">
            {transaction.currency || 'INR'} ·{' '}
            {isRefund ? 'Adjustment / Refund' : isIncome ? 'Income' : 'Expense'}
          </Text>

          {/* Status badge */}
          <StatusBadge
            variant={statusVariant}
            label={transaction.status === 'RECONCILED' ? 'VERIFIED' : (transaction.status === 'RECORDED' || !transaction.status ? 'VERIFICATION PENDING' : transaction.status)}
            size="md"
          />
        </View>

        {/* ── Transaction Information ── */}
        <DetailSection title="Transaction Information" iconName="Receipt">
          <DetailRow
            label="Description"
            value={transaction.description || 'Community Transaction'}
            iconName="Tag"
          />
          <DetailRow
            label="Category / Domain"
            value={transaction.domain || 'INVOICE'}
            iconName="Building"
          />
          <DetailRow
            label="Date & Time"
            value={formattedDate}
            iconName="Calendar"
          />
          <DetailRow
            label="Payment Mode"
            value={transaction.paymentMethod || 'OTHER'}
            iconName="CreditCard"
          />
          {transaction.receiptNumber ? (
            <DetailRow
              label="Receipt / Reference #"
              value={transaction.receiptNumber}
              copyable
              iconName="Hash"
            />
          ) : null}
        </DetailSection>

        {/* ── Audit Tracing ── */}
        <DetailSection title="Reference & Verification" iconName="Hash">
          <DetailRow
            label="Transaction ID"
            value={transaction.id}
            copyable
            iconName="Hash"
          />
          {transaction.referenceId ? (
            <DetailRow
              label={`${transaction.referenceType || 'Source'} Reference`}
              value={transaction.referenceId}
              copyable
              iconName="Tag"
            />
          ) : null}
          {formattedCreatedAt ? (
            <DetailRow
              label="Recorded In Ledger"
              value={formattedCreatedAt}
              iconName="Clock"
            />
          ) : null}
          {formattedUpdatedAt ? (
            <DetailRow
              label="Verified At"
              value={formattedUpdatedAt}
              isLast
              iconName="Clock"
            />
          ) : null}
        </DetailSection>

        {/* Immutability notice */}
        <View className="mb-4 flex-row items-center gap-3 rounded-xl bg-muted p-3">
          <Icon as={ShieldCheck} size={16} className="shrink-0 text-muted-foreground" />
          <Text className="flex-1 text-2xs font-medium text-muted-foreground">
            This record is permanently committed to the community ledger for audit compliance.
          </Text>
        </View>

        {/* Action: Settle / Mark as Paid */}
        {transaction.domain === 'EXPENSE' && (upperStatus === 'UNPAID' || upperStatus === 'PENDING') ? (
          <Button
            onPress={() => {
              onClose();
              router.push({
                pathname: '/(resident)/admin/billing/expenses/[id]',
                params: { id: transaction.referenceId },
              } as any);
            }}
            variant="success"
            className="mb-3 w-full"
            accessibilityRole="button"
            accessibilityLabel="View and mark expense as paid">
            Settle / Mark as Paid
          </Button>
        ) : null}

        {/* Close */}
        <Button
          variant="outline"
          onPress={onClose}
          className="w-full"
          accessibilityRole="button"
          accessibilityLabel="Close transaction details">
          Close
        </Button>
      </View>
    </BottomSheet>
  );
};

export default TransactionDetailSheet;
