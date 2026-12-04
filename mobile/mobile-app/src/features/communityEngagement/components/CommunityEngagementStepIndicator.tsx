import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { WizardStepMeta } from '../types/communityEngagement.types';
import { cn } from '@/lib/utils';

export interface CommunityEngagementStepIndicatorProps {
  steps: WizardStepMeta[];
  currentStepIndex: number;
  onStepPress?: (index: number) => void;
}

export const CommunityEngagementStepIndicator: React.FC<CommunityEngagementStepIndicatorProps> = ({
  steps,
  currentStepIndex,
  onStepPress,
}) => {
  return (
    <View className="border-b border-border/60 bg-card px-4 py-3">
      {/* Horizontal Progress Bars */}
      <View className="flex-row items-center gap-1.5">
        {steps.map((step, idx) => {
          const isCompleted = idx < currentStepIndex;
          const isActive = idx === currentStepIndex;
          const isUpcoming = idx > currentStepIndex;

          return (
            <TouchableOpacity
              key={step.key}
              disabled={isUpcoming || !onStepPress}
              onPress={() => onStepPress && onStepPress(idx)}
              activeOpacity={0.7}
              hitSlop={{ top: 16, bottom: 16 }}
              className="flex-1 py-1"
              accessibilityRole="button"
              accessibilityLabel={`Step ${idx + 1}: ${step.title}. ${
                isCompleted ? 'Completed' : isActive ? 'Active' : 'Pending'
              }`}
            >
              <View
                className={cn(
                  'h-1.5 rounded-full',
                  isCompleted
                    ? 'bg-primary'
                    : isActive
                    ? 'bg-primary'
                    : 'bg-muted'
                )}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Active step name and step count indicator */}
      <View className="mt-1.5 flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 text-2xs font-semibold text-primary-ink" numberOfLines={1}>
          {steps[currentStepIndex]?.title}
        </Text>
        <Text className="text-2xs font-medium text-muted-foreground">
          {currentStepIndex + 1} of {steps.length}
        </Text>
      </View>
    </View>
  );
};

export default CommunityEngagementStepIndicator;
