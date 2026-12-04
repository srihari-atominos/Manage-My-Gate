import React from 'react';
import { View, Text, Switch } from 'react-native';
import { cn } from '../../lib/utils';
import { brand } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';

export interface ToggleSwitchProps {
  label?: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export const ToggleSwitch = ({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
  className,
}: ToggleSwitchProps) => {
  const { colors } = useTheme();
  return (
    <View className={cn('min-h-touch flex-row items-center justify-between py-2', className)}>
      {(label || description) ? (
        <View className={cn('min-w-0 flex-1 pe-4', disabled && 'opacity-50')}>
          {label && (
            <Text className="font-sans text-sm font-semibold text-foreground">
              {label}
            </Text>
          )}
          {description && (
            <Text className="mt-0.5 font-sans text-xs text-muted-foreground">
              {description}
            </Text>
          )}
        </View>
      ) : null}
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.input, true: colors.primary }}
        thumbColor={brand.white}
        ios_backgroundColor={colors.input}
        accessibilityLabel={label}
      />
    </View>
  );
};
