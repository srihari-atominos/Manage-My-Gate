import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Check } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';

export interface TermsConsentCheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  onPressTerms: () => void;
  onPressPrivacy: () => void;
  className?: string;
}

export const TermsConsentCheckbox = ({
  checked,
  onCheckedChange,
  onPressTerms,
  onPressPrivacy,
  className,
}: TermsConsentCheckboxProps) => {
  const { colors } = useTheme();
  return (
    <View className={cn('flex-row items-start', className)}>
      <Pressable
        onPress={() => onCheckedChange(!checked)}
        hitSlop={12}
        className={cn(
          'me-3 mt-0.5 h-5 w-5 items-center justify-center rounded-md border',
          checked ? 'border-primary bg-primary' : 'border-input bg-card'
        , 'active:opacity-70')}
        accessibilityRole="checkbox"
        accessibilityLabel="I agree to the Terms of Service and Privacy Policy"
        accessibilityState={{ checked }}
      >
        {checked && <Check size={13} color={colors.onPrimary} strokeWidth={3} />}
      </Pressable>
      
      <Text className="flex-1 text-sm font-medium text-muted-foreground">
        I agree to the{' '}
        <Text 
          onPress={onPressTerms}
          className="text-sm font-semibold text-primary-ink underline"
        >
          Terms of Service
        </Text>
        {' '}and{' '}
        <Text 
          onPress={onPressPrivacy}
          className="text-sm font-semibold text-primary-ink underline"
        >
          Privacy Policy
        </Text>
        .
      </Text>
    </View>
  );
};
