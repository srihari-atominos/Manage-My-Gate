import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';

interface AssessmentFlowFooterProps {
  onBack: () => void;
  onNext: () => void;
  isFirstStep: boolean;
  isLastStep: boolean;
  loading?: boolean;
}

export const AssessmentFlowFooter: React.FC<AssessmentFlowFooterProps> = ({
  onBack,
  onNext,
  isFirstStep,
  isLastStep,
  loading = false,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="border-t border-border bg-card px-4 pt-3"
    >
      <View className="w-full max-w-[520px] flex-row gap-3 self-center">
      {!isFirstStep && (
        <Button
          variant="outline"
          size="lg"
          className="flex-1"
          onPress={onBack}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Back step"
        >
          Back
        </Button>
      )}

      <Button
        variant="default"
        size="lg"
        className="flex-1"
        onPress={onNext}
        loading={loading}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={isLastStep ? 'Create & Activate Assessment Rule' : 'Continue to next step'}
      >
        {isLastStep ? 'Create & Activate Rule' : 'Continue'}
      </Button>
      </View>
    </View>
  );
};

export default AssessmentFlowFooter;
