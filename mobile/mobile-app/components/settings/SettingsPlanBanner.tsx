import React from 'react';
import { View, Pressable } from 'react-native';
import { Sparkles, ChevronRight } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

export interface SettingsPlanBannerProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  className?: string;
}

export const SettingsPlanBanner: React.FC<SettingsPlanBannerProps> = ({
  title,
  description,
  actionLabel,
  onActionPress,
  className,
}) => {
  const { t } = useTranslation();

  const displayTitle = title || t('plan_status_active', 'Active Community Membership');
  const displayDesc =
    description ||
    t('plan_banner_desc', 'All premium gate & community features are fully unlocked for your residence.');
  const displayAction = actionLabel || t('learn_more', 'Learn more');

  return (
    <View
      className={cn(
        'mx-4 mt-4 rounded-3xl bg-secondary p-4',
        className
      )}
    >
      <View className="flex-row items-start gap-3">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
          <Icon as={Sparkles} size={18} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-secondary-foreground" numberOfLines={1}>
            {displayTitle}
          </Text>
          <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
            {displayDesc}
          </Text>

          {onActionPress ? (
            <Pressable
              onPress={onActionPress}
              className="mt-3 flex-row items-center gap-1 self-start active:opacity-75 min-h-[2.75rem]"
              hitSlop={12}
              accessibilityRole="button"
            >
              <Text className="text-xs font-bold text-primary-ink">
                {displayAction}
              </Text>
              <Icon as={ChevronRight} size={14} className="text-primary-ink" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
};

export default SettingsPlanBanner;
