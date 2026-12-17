import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
  checkedColor?: string;
  checkedBorderColor?: string;
  uncheckedBorderColor?: string;
  uncheckedBgColor?: string;
  boxStyle?: any;
  labelStyle?: any;
}

export const Checkbox = ({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  className,
  labelClassName,
  checkedColor,
  checkedBorderColor,
  uncheckedBorderColor,
  uncheckedBgColor,
  boxStyle,
  labelStyle,
}: CheckboxProps) => {
  const { colors } = useTheme();
  return (
    <Pressable
      className={cn('flex-row items-start', disabled && 'opacity-50', className, 'active:opacity-70')}
      hitSlop={10}
      onPress={() => !disabled && onCheckedChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
    >
      <View
        style={[
          checked
            ? checkedColor
              ? { backgroundColor: checkedColor, borderColor: checkedBorderColor || checkedColor }
              : undefined
            : uncheckedBorderColor || uncheckedBgColor
            ? { backgroundColor: uncheckedBgColor || 'transparent', borderColor: uncheckedBorderColor || 'transparent' }
            : undefined,
          boxStyle,
        ]}
        className={cn(
          'mt-0.5 h-[1.375rem] w-[1.375rem] items-center justify-center rounded-md border-[1.5px]',
          checked
            ? !checkedColor && 'border-primary bg-primary'
            : !uncheckedBorderColor && 'border-input bg-card'
        )}
      >
        {checked && <Check size={14} color={checkedColor ? '#FFFFFF' : colors.onPrimary} strokeWidth={3} />}
      </View>
      {(Boolean(label) || Boolean(description)) && (
        <View className="ms-2 flex-1 justify-center">
          {Boolean(label) && (
            <Text
              style={labelStyle}
              className={cn('text-[0.9375rem] font-medium font-sans text-foreground', labelClassName)}
            >
              {label}
            </Text>
          )}
          {Boolean(description) && (
            <Text className="mt-0.5 text-xs text-muted-foreground">
              {description}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
};
