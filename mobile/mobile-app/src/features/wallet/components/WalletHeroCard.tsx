import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { ShieldCheck, Plus, RotateCcw } from 'lucide-react-native';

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
    <View
      className={`bg-navy rounded-3xl p-5 shadow-md mb-4 ${className}`}
    >
      {/* Header Row: Label & Verified Badge */}
      <View className="flex-row items-center justify-between mb-2">
        <Text className="flex-1 min-w-0 text-micro font-bold text-navy-foreground/70 uppercase tracking-widest" numberOfLines={1}>
          Available Wallet Balance
        </Text>

        {isVerified ? (
          <View className="flex-row items-center bg-navy-foreground/10 px-3 py-1 rounded-full ms-2">
            <Icon as={ShieldCheck} size={12} className="text-navy-foreground me-1 shrink-0" />
            <Text className="text-2xs font-semibold text-navy-foreground">Verified Ledger</Text>
          </View>
        ) : null}
      </View>

      {/* Main Balance Display */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        className="text-3xl font-extrabold text-navy-foreground tracking-tight mb-5"
      >
        {formattedBalance}
      </Text>

      {/* One orange primary (top-up); refund is the quiet secondary action. */}
      {onTopUpPress || onRefundPress ? (
        <View className="flex-row gap-3">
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
              variant="secondary"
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
    </View>
  );
}

export default WalletHeroCard;
