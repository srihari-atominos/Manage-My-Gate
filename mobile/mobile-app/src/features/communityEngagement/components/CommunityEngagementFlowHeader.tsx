import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ArrowLeft, Bell, BarChart3 } from 'lucide-react-native';
import { EngagementContentType } from '../types/communityEngagement.types';
import { useTheme } from '@/lib/theme';

export interface CommunityEngagementFlowHeaderProps {
  contentType: EngagementContentType;
  stepTitle: string;
  stepSubtitle?: string;
  stepIndex: number;
  totalSteps: number;
  isEditMode?: boolean;
  onBack?: () => void;
}

export const CommunityEngagementFlowHeader: React.FC<CommunityEngagementFlowHeaderProps> = ({
  contentType,
  stepTitle,
  stepSubtitle,
  stepIndex,
  totalSteps,
  isEditMode = false,
  onBack,
}) => {
  const isNotice = contentType === 'NOTICE';
  const IconComp = isNotice ? Bell : BarChart3;
  const typeLabel = isNotice ? 'Notice' : 'Poll';

  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      className="gap-2 border-b border-border/60 bg-card px-4 pb-3 tablet:px-6"
      style={{ paddingTop: Math.max(insets.top, 12) }}
    >
      {/* Top action row */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              className="h-touch w-touch items-center justify-center rounded-full border border-border/60 bg-card shadow-xs"
              accessibilityRole="button"
              accessibilityLabel={stepIndex > 0 ? 'Go back to previous step' : 'Go back'}
            >
              <ArrowLeft size={20} color={colors.foreground} />
            </TouchableOpacity>
          ) : null}

          <View className="min-w-0 flex-1">
            <Text className="text-base font-bold tracking-tight text-foreground" numberOfLines={1}>
              {isEditMode
                ? isNotice
                  ? 'Edit Community Notice'
                  : 'Edit Community Poll'
                : isNotice
                ? 'Create Community Notice'
                : 'Create Community Poll'}
            </Text>
            <Text variant="muted" className="text-2xs font-medium">
              Step {stepIndex + 1} of {totalSteps}
            </Text>
          </View>
        </View>

        {/* Static Locked Type Badge (No dropdown, no chevron, read-only) */}
        <View className="shrink-0 flex-row items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5">
          <IconComp size={14} color={colors.primary} />
          <Text className="text-2xs font-bold text-primary-ink">{typeLabel}</Text>
        </View>

      </View>

      {/* Step title & subtitle */}
      <View className="mt-1">
        <Text accessibilityRole="header" className="text-xl font-bold tracking-tight text-foreground" numberOfLines={1}>{stepTitle}</Text>
        {stepSubtitle ? (
          <Text variant="muted" className="mt-1 text-xs font-medium leading-snug text-muted-foreground" numberOfLines={2}>
            {stepSubtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

export default CommunityEngagementFlowHeader;
