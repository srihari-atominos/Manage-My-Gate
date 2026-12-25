import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Bell, BarChart3 } from 'lucide-react-native';
import { EngagementContentType } from '../types/communityEngagement.types';
import { FlowTypePill } from '@/components/ui/FlowTypePill';
import { BackButton } from '@/components/ui/BackButton';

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

  return (
    <View
      className="gap-2 border-b border-border bg-card px-4 pb-3 tablet:px-6"
      style={{ paddingTop: Math.max(insets.top, 12) + 4 }}
    >
      {/* Top action row */}
      <View className="min-h-11 flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          {onBack ? (
            <BackButton
              onPress={onBack}
              accessibilityLabel={stepIndex > 0 ? 'Go back to previous step' : 'Go back'}
            />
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
        <FlowTypePill icon={IconComp} label={typeLabel} />

      </View>

      {/* Step title & subtitle */}
      <View className="mt-1">
        <Text accessibilityRole="header" className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{stepTitle}</Text>
      </View>
    </View>
  );
};

export default CommunityEngagementFlowHeader;
