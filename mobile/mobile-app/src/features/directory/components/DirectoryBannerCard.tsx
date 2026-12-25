import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { ContactRound, MessageSquare } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { FeatureBannerCard } from '@/components/ui/FeatureBannerCard';

interface DirectoryBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const DirectoryBannerCard: React.FC<DirectoryBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  className,
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <FeatureBannerCard
        id="directory"
        image={require('../../../../assets/images/banners/photo_directory.jpg')}
        title={t('banner_directory_title', 'Resident Directory')}
        subtitle={t('banner_directory_sub', 'Neighbors, unit contacts & direct connect.')}
        icon={ContactRound}
        onPress={onExplorePress ? handlePress : undefined}
      />

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-2 flex-row items-center justify-between gap-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/directory' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card px-3 shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Residents Directory"
          >
            <ContactRound size={16} color={colors.success} />
            <Text className="text-xs font-bold text-foreground">Residents</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/notes' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card px-3 shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Community Notes"
          >
            <MessageSquare size={16} color={colors.primaryInk} />
            <Text className="text-xs font-bold text-foreground">Notes</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default DirectoryBannerCard;
