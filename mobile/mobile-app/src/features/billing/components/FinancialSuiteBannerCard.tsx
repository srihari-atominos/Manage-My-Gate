import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { Wallet, CreditCard, History } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useResponsive } from '@/lib/theme/responsive';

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
  const { width: windowWidth } = useWindowDimensions();
  // Banner width fits phone screens (windowWidth - 32). Uses high-definition 1600x732 assets (2.185:1 ratio).
  const { isTablet } = useResponsive();
  const cardWidth = isTablet ? windowWidth - 64 : Math.min(windowWidth - 32, 560);
  const cardHeight = Math.round((cardWidth - 8) * (732 / 1600));

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={handlePress}
        disabled={!onExplorePress}
        accessibilityRole="button"
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="rounded-3xl overflow-hidden shadow-xs bg-card relative self-center"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_financial.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_billing_title', 'Financial Suite')}
          />
        </View>
      </TouchableOpacity>

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="flex-row items-center justify-between gap-2 mt-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/wallet' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border/60 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Digital Wallet"
          >
            <Wallet size={14} className="text-success" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>Wallet</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/my-dues' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border/60 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Dues & Payments"
          >
            <CreditCard size={14} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>Payments</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/billing/history' as any)}
            className="flex-1 min-h-touch flex-row items-center justify-center gap-2 py-2 px-3 rounded-full bg-card border border-border/60 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Open Financial History"
          >
            <History size={14} className="text-info" />
            <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>History</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default FinancialSuiteBannerCard;
