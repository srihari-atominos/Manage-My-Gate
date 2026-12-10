import React from 'react';
import { View } from 'react-native';
import { ChevronRight, CheckCircle2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { PressableScale } from '@/lib/theme/motion';
import { useTranslation } from '@/src/utils/i18n';

export interface SettingsNudgeRowProps {
  title?: string;
  percentage?: number;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  className?: string;
}

export const SettingsNudgeRow: React.FC<SettingsNudgeRowProps> = ({
  title,
  percentage = 85,
  description,
  actionLabel,
  onActionPress,
  className,
}) => {
  const { t } = useTranslation();

  const displayTitle = title || t('profile_nudge_title', 'Profile Completion');
  const displayDesc = description || t('profile_nudge_desc', 'Complete your emergency contacts and vehicle info.');
  const displayAction = actionLabel || t('update_details', 'Update');

  return (
    <PressableScale
      onPress={onActionPress}
      className={cn(
        'mx-4 mt-3 rounded-3xl bg-card border border-border/60 p-4 shadow-sm',
        className
      )}
      accessibilityRole="button"
      accessibilityLabel={`${displayTitle}, ${percentage}%`}
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3 flex-1 min-w-0">
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft">
            <Icon as={CheckCircle2} size={18} className="text-success" />
          </View>
          <View className="flex-1 min-w-0">
            <View className="flex-row items-center gap-2">
              <Text className="shrink text-sm font-bold text-foreground" numberOfLines={1}>
                {displayTitle}
              </Text>
              <View className="shrink-0 rounded-full bg-success-soft px-2 py-0.5">
                <Text className="text-micro font-bold text-success">
                  {percentage}%
                </Text>
              </View>
            </View>
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              {displayDesc}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1 shrink-0">
          <Text className="text-xs font-bold text-primary-ink">{displayAction}</Text>
          <Icon as={ChevronRight} size={14} className="text-primary-ink" />
        </View>
      </View>
    </PressableScale>
  );
};

export default SettingsNudgeRow;
