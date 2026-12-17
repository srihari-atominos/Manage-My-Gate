import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ArrowLeft, X, Sliders } from 'lucide-react-native';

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
  return (
    <View className="flex-row items-center justify-between gap-3 bg-card px-4 py-3">
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        {currentStep > 0 ? (
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            className="h-11 w-11 items-center justify-center rounded-xl bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Go back to previous step"
          >
            <Icon as={ArrowLeft} size={20} className="text-foreground" />
          </TouchableOpacity>
        ) : (
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <Icon as={Sliders} size={20} className="text-primary" />
          </View>
        )}

        <View className="min-w-0 flex-1">
          <Text
            accessibilityRole="header"
            className="text-xl font-extrabold tracking-tight text-foreground"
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

      <TouchableOpacity
        onPress={onCancel}
        activeOpacity={0.7}
        className="h-11 w-11 items-center justify-center rounded-full bg-muted"
        accessibilityRole="button"
        accessibilityLabel="Cancel assessment wizard"
      >
        <Icon as={X} size={18} className="text-muted-foreground" />
      </TouchableOpacity>
    </View>
  );
};

export default AssessmentFlowHeader;
