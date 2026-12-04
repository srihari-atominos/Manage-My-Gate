import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';

export interface AssessmentStepDef {
  key: string;
  title: string;
}

interface AssessmentStepIndicatorProps {
  steps: AssessmentStepDef[];
  currentStepIndex: number;
}

export const AssessmentStepIndicator: React.FC<AssessmentStepIndicatorProps> = ({
  steps,
  currentStepIndex,
}) => {
  return (
    <View
      className="border-b border-border bg-card px-5 pb-3 pt-3"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: steps.length, now: currentStepIndex + 1 }}
    >
      <View className="mb-2.5 flex-row items-center gap-1.5">
        {steps.map((step, idx) => {
          const isActive = idx === currentStepIndex;
          const isCompleted = idx < currentStepIndex;
          return (
            <View
              key={step.key}
              className={`h-1.5 flex-1 rounded-full ${
                isCompleted || isActive ? 'bg-primary' : 'bg-muted'
              }`}
            />
          );
        })}
      </View>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
          {steps[currentStepIndex]?.title || ''}
        </Text>
        <Text className="text-2xs font-semibold text-muted-foreground">
          {currentStepIndex + 1} / {steps.length}
        </Text>
      </View>
    </View>
  );
};

export default AssessmentStepIndicator;
