import React from 'react';
import { View } from 'react-native';
import { ChevronRight, CheckCircle2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { elevation } from '@/lib/theme/tokens';
import { PressableScale } from '@/lib/theme/motion';
import { useTranslation } from '@/src/utils/i18n';
import { useResidentLook } from '@/src/features/persona/residentLook';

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
  const residentLook = useResidentLook();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, percentage));

  const displayTitle = title || t('profile_nudge_title', 'Profile Completion');
  const displayDesc = description || t('profile_nudge_desc', 'Complete your emergency contacts and vehicle info.');
  const displayAction = actionLabel || t('update_details', 'Update');

  return (
    <PressableScale
      onPress={onActionPress}
      style={[elevation.raised as any, { backgroundColor: colors.card }]}
      className={cn(
        'mx-4 mt-2.5 rounded-3xl border border-border bg-card px-3.5 py-3',
        className
      )}
      accessibilityRole="button"
      accessibilityLabel={`${displayTitle}, ${percentage}%`}
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3 flex-1 min-w-0">
          <View className={cn('h-9 w-9 shrink-0 items-center justify-center rounded-full', residentLook ? 'bg-info-soft' : 'bg-primary/10')}>
            <Icon as={CheckCircle2} size={18} className={residentLook ? 'text-info' : 'text-primary'} />
          </View>
          <View className="flex-1 min-w-0">
            <View className="flex-row items-center gap-2">
              <Text className="shrink text-sm font-bold text-foreground" numberOfLines={1}>
                {displayTitle}
              </Text>
              <View className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-micro font-bold text-primary-ink">
                  {percentage}%
                </Text>
              </View>
            </View>
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {displayDesc}
            </Text>
            <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <View className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </View>
          </View>
        </View>

        <View className="flex-row items-center gap-1 shrink-0">
          <Text className={cn('text-xs font-bold', residentLook ? 'text-info' : 'text-primary-ink')}>{displayAction}</Text>
          <Icon as={ChevronRight} size={14} className={residentLook ? 'text-info' : 'text-primary-ink'} />
        </View>
      </View>
    </PressableScale>
  );
};

export default SettingsNudgeRow;
