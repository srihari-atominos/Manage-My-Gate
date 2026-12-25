import React from 'react';
import { AmountHeroPanel } from '@/components/ui/AmountHeroPanel';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { ShieldCheck, Plus, RotateCcw, Wallet } from 'lucide-react-native';

export interface WalletHeroCardProps {
  balance: number;
  onTopUpPress?: () => void;
  onRefundPress?: () => void;
  isVerified?: boolean;
  topUpLabel?: string;
  refundLabel?: string;
  refundDisabled?: boolean;
  /** Online top-up unavailable (e.g. no payment gateway configured): the button is shown disabled. */
  topUpDisabled?: boolean;
  className?: string;
  loading?: boolean;
}

export function WalletHeroCard({
  balance = 0,
  onTopUpPress,
  onRefundPress,
  isVerified = true,
  topUpLabel = 'Add Money',
  refundLabel = 'Refund',
  refundDisabled = false,
  topUpDisabled = false,
  className = '',
  loading = false,
}: WalletHeroCardProps) {
  const formattedBalance = `₹${balance.toLocaleString('en-IN')}`;

  return (
    <AmountHeroPanel
      className={`mb-4 ${className}`}
      label="Available Wallet Balance"
      amount={formattedBalance}
      chipLabel={isVerified ? 'Verified Ledger' : undefined}
      chipIcon={ShieldCheck}
      icon={Wallet}
    >
      {/* One orange primary (top-up); refund is the quiet secondary action. */}
      {onTopUpPress || onRefundPress ? (
        <View className="mt-5 flex-row gap-3">
          {onTopUpPress ? (
            <Button
              variant="default"
              size="lg"
              // Two buttons share the card width; the default large padding cut "Add Money" short.
              className="flex-1 px-3"
              onPress={onTopUpPress}
              disabled={topUpDisabled || loading}
              loading={loading}
              leftIcon={Plus}
              accessibilityRole="button"
              accessibilityLabel={topUpLabel}
            >
              {topUpLabel}
            </Button>
          ) : null}
          {onRefundPress ? (
            <Button
              variant="on-ink"
              size="lg"
              className="flex-1 px-3"
              onPress={onRefundPress}
              disabled={refundDisabled || loading}
              leftIcon={RotateCcw}
              accessibilityRole="button"
              accessibilityLabel={refundLabel}
            >
              {refundLabel}
            </Button>
          ) : null}
        </View>
      ) : null}
    </AmountHeroPanel>
  );
}

export default WalletHeroCard;
