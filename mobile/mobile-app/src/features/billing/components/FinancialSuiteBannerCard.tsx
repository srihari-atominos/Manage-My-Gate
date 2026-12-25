import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { CreditCard, History, Wallet } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { FeatureBannerCard } from '@/components/ui/FeatureBannerCard';

interface FinancialSuiteBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const FinancialSuiteBannerCard: React.FC<FinancialSuiteBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  className,
}) => {
  const router = useRouter();
  const { t } = useTranslation();

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <FeatureBannerCard
        id="billing"
        image={require('../../../../assets/images/banners/photo_financial.jpg')}
        title={t('banner_billing_title', 'Financial Suite')}
        subtitle={t('banner_billing_sub', 'Pay maintenance dues & top up wallet.')}
        icon={Wallet}
        onPress={onExplorePress ? handlePress : undefined}
      />

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="flex-row items-center justify-between gap-2 mt-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/wallet' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Digital Wallet"
          >
            <Icon as={Wallet} size={14} className="text-success" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>Wallet</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/my-dues' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Dues & Payments"
          >
            <Icon as={CreditCard} size={14} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>Payments</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/history' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Financial History"
          >
            <Icon as={History} size={14} className="text-info" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>History</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default FinancialSuiteBannerCard;
