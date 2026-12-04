/**
 * Amenity Management Phase 6B.2 - Step Indicator
 * Segmented progress tracker for the amenity booking wizard.
 */

import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';

export interface WizardStepItem {
  key: string;
  title: string;
}

export interface AmenityBookingStepIndicatorProps {
  steps: WizardStepItem[];
  currentStepIndex: number;
}

export const AmenityBookingStepIndicator: React.FC<AmenityBookingStepIndicatorProps> = ({
  steps,
  currentStepIndex,
}) => {
  const currentStep = steps[currentStepIndex] || steps[0];
  const totalSteps = steps.length;
  const progressPercent = Math.round(((currentStepIndex + 1) / totalSteps) * 100);

  return (
    <View
      className="gap-2 border-b border-border bg-card px-4 py-3"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: totalSteps, now: currentStepIndex + 1 }}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="small" className="min-w-0 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
          Step {currentStepIndex + 1} of {totalSteps}: {currentStep.title}
        </Text>
        <Text variant="muted" className="text-2xs font-semibold text-muted-foreground">
          {progressPercent}%
        </Text>
      </View>

      {/* Segmented Progress Track */}
      <View className="flex-row items-center gap-1.5">
        {steps.map((step, idx) => {
          const isCompleted = idx < currentStepIndex;
          const isCurrent = idx === currentStepIndex;

          return (
            <View
              key={step.key || idx}
              className={`h-1.5 flex-1 rounded-full ${
                isCompleted
                  ? 'bg-primary'
                  : isCurrent
                  ? 'bg-primary/80'
                  : 'bg-muted'
              }`}
            />
          );
        })}
      </View>
    </View>
  );
};

export default AmenityBookingStepIndicator;
