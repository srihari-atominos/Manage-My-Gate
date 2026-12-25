import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ChevronLeft, X } from 'lucide-react-native';

interface AssessmentFlowHeaderProps {
  stepTitle: string;
  currentStep: number;
  totalSteps: number;
  onBack: () => void;
  onCancel: () => void;
}

export const AssessmentFlowHeader: React.FC<AssessmentFlowHeaderProps> = ({
  stepTitle,
  currentStep,
  totalSteps,
  onBack,
  onCancel,
}) => {
  const isFirstStep = currentStep === 0;

  return (
    <View className="flex-row items-center justify-between gap-3 bg-card px-4 pb-3 pt-1">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        {/*
          The same back affordance every other screen has: a chevron in a round
          card disc, top-left. The wizard used to show a square grey arrow on
          later steps and a decorative icon tile on the first one, so the first
          step's only exit was an X on the far right — the one corner a user
          does not look in for "back".

          On the first step back leaves the wizard, so the X beside it would be
          a second button doing the same thing; it is only shown once back means
          "previous step" and cancel is genuinely a different action.
        */}
        <TouchableOpacity
          onPress={isFirstStep ? onCancel : onBack}
          activeOpacity={0.7}
          hitSlop={4}
          className="size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-2xs"
          accessibilityRole="button"
          accessibilityLabel={isFirstStep ? 'Go back' : 'Go back to previous step'}
        >
          <Icon as={ChevronLeft} size={20} className="text-foreground" />
        </TouchableOpacity>

        <View className="min-w-0 flex-1">
          <Text
            accessibilityRole="header"
            className="text-lg leading-6 font-extrabold tracking-tight text-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {stepTitle}
          </Text>
          <Text className="text-xs font-medium text-muted-foreground">
            Step {currentStep + 1} of {totalSteps}
          </Text>
        </View>
      </View>

      {!isFirstStep ? (
        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="size-10 shrink-0 items-center justify-center rounded-full bg-muted"
          accessibilityRole="button"
          accessibilityLabel="Cancel assessment wizard"
        >
          <Icon as={X} size={18} className="text-muted-foreground" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export default AssessmentFlowHeader;
