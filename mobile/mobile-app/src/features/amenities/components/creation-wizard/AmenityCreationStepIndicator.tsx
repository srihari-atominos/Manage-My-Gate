import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Check } from 'lucide-react-native';
import { CreationStepMeta } from '../../constants/amenityCatalogPresets';
import { cn } from '@/lib/utils';

export interface AmenityCreationStepIndicatorProps {
  steps: CreationStepMeta[];
  currentStepIndex: number;
  onStepPress?: (index: number) => void;
}

export const AmenityCreationStepIndicator: React.FC<AmenityCreationStepIndicatorProps> = ({
  steps,
  currentStepIndex,
  onStepPress,
}) => {
  return (
    <View className="bg-card border-b border-border/60 px-4 pt-1 pb-3">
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
              hitSlop={{ top: 12, bottom: 12 }}
              className="flex-1 py-2"
              accessibilityState={{ selected: isActive, disabled: isUpcoming || !onStepPress }}
              accessibilityRole="button"
              accessibilityLabel={`Step ${idx + 1}: ${step.title}. ${
                isCompleted ? 'Completed' : isActive ? 'Active' : 'Pending'
              }`}
            >
              <View
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  isCompleted ? 'bg-primary/50' : isActive ? 'bg-primary' : 'bg-muted'
                )}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Active step name and pill preview */}
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 min-w-0 text-xs font-semibold text-primary-ink" numberOfLines={1}>
          {steps[currentStepIndex]?.title}
        </Text>
        <Text className="text-2xs font-medium text-muted-foreground">
          {currentStepIndex + 1} of {steps.length}
        </Text>
      </View>
    </View>
  );
};

export default AmenityCreationStepIndicator;
