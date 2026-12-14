import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { SubmitStatusButton, type SubmitStatus } from '@/components/ui/SubmitStatusButton';
import { brand } from '@/lib/theme';

interface AssessmentFlowFooterProps {
  onBack: () => void;
  onNext: () => void;
  isFirstStep: boolean;
  isLastStep: boolean;
  loading?: boolean;
  /** Drives the final Create button: spinner while saving, green tick once created. */
  createStatus?: SubmitStatus;
}

export const AssessmentFlowFooter: React.FC<AssessmentFlowFooterProps> = ({
  onBack,
  onNext,
  isFirstStep,
  isLastStep,
  loading = false,
  createStatus = 'idle',
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="border-t border-border bg-card px-4 pt-3"
    >
      <View className="w-full max-w-[520px] native:tablet:max-w-full flex-row gap-3 self-center">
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

      {isLastStep ? (
        <SubmitStatusButton
          status={createStatus !== 'idle' ? createStatus : loading ? 'loading' : 'idle'}
          label="Create"
          loadingLabel="Creating…"
          successLabel="Created"
          onPress={onNext}
          color={brand.orange}
          textColor={brand.navy}
          className="flex-1"
        />
      ) : (
        <Button
          variant="default"
          size="lg"
          className="flex-1"
          onPress={onNext}
          loading={loading}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Next step"
        >
          Next
        </Button>
      )}
      </View>
    </View>
  );
};

export default AssessmentFlowFooter;
