import * as React from 'react';
import { TextInput, View, TouchableOpacity, TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useTranslation } from '../../src/utils/i18n';
import { Text } from './text';
import { splitRequiredLabel } from '../forms/requiredLabel';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
  leftIcon?: React.ReactNode;
  /** Marks the field mandatory: a red asterisk after the label. */
  required?: boolean;
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, InputProps>(
  ({ label, error, isPassword = false, leftIcon, required, className = '', onFocus, onBlur, ...props }, ref) => {
    const requiredLabel = splitRequiredLabel(label, required);
    const [secureTextEntry, setSecureTextEntry] = React.useState(isPassword);
    const [isFocused, setIsFocused] = React.useState(false);
    const { colors } = useTheme();
    const { translateText } = useTranslation();

    return (
      <View className="w-full gap-2">
        {Boolean(label) && (
          <Text className="text-xs font-semibold text-foreground">
            {requiredLabel.text}
            {requiredLabel.isRequired ? <Text className="text-xs font-semibold text-danger"> *</Text> : null}
          </Text>
        )}

        <View
          className={cn(
            'relative min-h-[3.25rem] flex-row items-center rounded-2xl border border-input bg-card px-4',
            props.editable === false && 'bg-muted',
            isFocused && !error && 'border-[1.5px] border-primary',
            Boolean(error) && 'border-[1.5px] border-danger'
          )}
        >
          {leftIcon && <View className="me-3" pointerEvents="none">{leftIcon}</View>}

          <TextInput
            ref={ref}
            placeholderTextColor={props.placeholderTextColor || colors.subtle}
            className={cn('min-w-0 flex-1 py-3 text-sm font-medium text-foreground', className)}
            style={[
              { includeFontPadding: false, textAlignVertical: props.multiline ? 'top' : 'center' },
              props.style,
            ]}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            {...props}
            secureTextEntry={isPassword ? secureTextEntry : props.secureTextEntry}
            placeholder={props.placeholder ? translateText(props.placeholder) : undefined}
          />

          {isPassword && (
            <TouchableOpacity
              onPress={() => setSecureTextEntry((prev) => !prev)}
              activeOpacity={0.7}
              className="ms-1 p-1"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel={secureTextEntry ? 'Show password' : 'Hide password'}
            >
              {secureTextEntry ? (
                <EyeOff size={20} color={colors.mutedForeground} />
              ) : (
                <Eye size={20} color={colors.mutedForeground} />
              )}
            </TouchableOpacity>
          )}
        </View>

        {error ? (
          <Text className="text-xs font-medium text-danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>
    );
  }
);

Input.displayName = 'Input';
export default Input;
