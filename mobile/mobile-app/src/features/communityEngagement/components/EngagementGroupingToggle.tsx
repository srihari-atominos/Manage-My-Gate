import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Megaphone, BarChart3, Layers } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';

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
    { id: 'ALL', label: t('all_engagements', 'All Engagements'), count: totalCount, icon: Layers },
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
        {modes.map((item) => {
          const isSelected = mode === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => onModeChange(item.id)}
              className={cn(
                'min-h-[60px] flex-1 items-center justify-center rounded-xl border px-1.5 py-2',
                isSelected
                  ? 'border-primary bg-primary active:bg-primary-strong'
                  : 'border-border/60 bg-card shadow-xs active:bg-muted'
              )}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.label}, ${item.count}`}
            >
              <View className="mb-1 flex-row items-center justify-center gap-1.5">
                <Icon
                  as={item.icon}
                  size={16}
                  className={isSelected ? 'text-primary-foreground' : 'text-primary'}
                />
                <View
                  className={cn(
                    'min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5',
                    isSelected ? 'bg-primary-foreground/15' : 'bg-primary/10'
                  )}
                >
                  <Text
                    className={cn(
                      'text-2xs font-bold',
                      isSelected ? 'text-primary-foreground' : 'text-primary-ink'
                    )}
                  >
                    {item.count}
                  </Text>
                </View>
              </View>
              <Text
                numberOfLines={1}
                className={cn(
                  'text-center text-2xs leading-tight',
                  isSelected ? 'font-bold text-primary-foreground' : 'font-semibold text-foreground'
                )}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export default EngagementGroupingToggle;
