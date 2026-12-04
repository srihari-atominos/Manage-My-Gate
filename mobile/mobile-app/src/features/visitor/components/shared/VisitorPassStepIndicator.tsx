import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/src/utils/i18n';

export interface StepItem {
  key: string;
  title: string;
}

export interface VisitorPassStepIndicatorProps {
  steps: StepItem[];
  currentStepIndex: number;
}

export const VisitorPassStepIndicator: React.FC<VisitorPassStepIndicatorProps> = ({
  steps,
  currentStepIndex,
}) => {
  const { t, translateText } = useTranslation();
  if (!steps || steps.length <= 1) {
    return null;
  }
  const currentStep = steps[currentStepIndex] || steps[0];
  const totalSteps = steps.length;
  const stepNumber = currentStepIndex + 1;
  const translatedTitle = translateText(currentStep.title);

  return (
    <View className="bg-card px-4 py-3 border-b border-border/60 gap-2">
      <View className="flex-row items-center justify-between gap-3">
        <Text numberOfLines={1} className="flex-1 min-w-0 text-xs font-semibold text-foreground">
          {t('step_indicator_format', `Step ${stepNumber} of ${totalSteps}: ${translatedTitle}`, {
            current: stepNumber,
            total: totalSteps,
            title: translatedTitle,
          })}
        </Text>
        <Text className="text-2xs font-semibold text-muted-foreground">
          {Math.round(((currentStepIndex + 1) / totalSteps) * 100)}%
        </Text>
      </View>

      {/* Segmented Progress Track */}
      <View className="flex-row gap-1.5 items-center">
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
                  ? 'bg-primary/60'
                  : 'bg-muted'
              }`}
            />
          );
        })}
      </View>
    </View>
  );
};
