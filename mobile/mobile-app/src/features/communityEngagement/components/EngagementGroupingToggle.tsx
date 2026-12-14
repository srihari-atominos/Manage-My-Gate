import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Megaphone, BarChart3, Layers } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';
import { PressableScale, enter } from '@/lib/theme';

export type EngagementPerspectiveMode = 'ALL' | 'NOTICES' | 'POLLS';

interface EngagementGroupingToggleProps {
  mode: EngagementPerspectiveMode;
  onModeChange: (newMode: EngagementPerspectiveMode) => void;
  noticeCount?: number;
  pollCount?: number;
}

export const EngagementGroupingToggle: React.FC<EngagementGroupingToggleProps> = ({
  mode,
  onModeChange,
  noticeCount,
  pollCount,
}) => {
  const { t } = useTranslation();

  const totalCount = (noticeCount || 0) + (pollCount || 0);

  const modes: { id: EngagementPerspectiveMode; label: string; count: number; icon: any }[] = [
    { id: 'ALL', label: t('all', 'All'), count: totalCount, icon: Layers },
    {
      id: 'NOTICES',
      label: t('notices_tab', 'Notices'),
      count: noticeCount || 0,
      icon: Megaphone,
    },
    {
      id: 'POLLS',
      label: t('polls_tab', 'Polls'),
      count: pollCount || 0,
      icon: BarChart3,
    },
  ];

  return (
    <View className="px-4 py-2">
      <View className="flex-row items-center gap-2">
        {modes.map((item, index) => {
          const isSelected = mode === item.id;
          return (
            <Animated.View key={item.id} entering={enter.pop(index)} className="min-w-0 flex-1">
              <PressableScale
                scaleTo={0.95}
                onPress={() => onModeChange(item.id)}
                className={cn(
                  'min-h-touch flex-row items-center justify-center gap-2 rounded-full px-2',
                  isSelected ? 'bg-primary' : 'bg-card shadow-xs'
                )}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${item.label}, ${item.count}`}
              >
                <Icon
                  as={item.icon}
                  size={14}
                  className={isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}
                />
                {/* Already translated via t(): translating again turned "Notices" into "Notice Board"
                    and "Polls" into "Community Polls", which were cut off in these narrow segments. */}
                <Text
                  skipTranslate
                  numberOfLines={1}
                  className={cn(
                    'shrink text-2xs leading-tight',
                    isSelected ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground'
                  )}
                >
                  {item.label}
                </Text>
                <View
                  className={cn(
                    'min-w-[1.25rem] items-center justify-center rounded-full px-2 py-0.5',
                    isSelected ? 'bg-primary-foreground/10' : 'bg-muted'
                  )}
                >
                  <Text
                    className={cn(
                      'text-2xs font-bold',
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {item.count}
                  </Text>
                </View>
              </PressableScale>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
};

export default EngagementGroupingToggle;
