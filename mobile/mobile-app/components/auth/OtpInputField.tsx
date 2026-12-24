import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { fontFamily, radius } from '../../lib/theme/tokens';

export interface OtpInputFieldProps {
  length?: number;
  value: string;
  onValueChange: (value: string) => void;
  error?: boolean;
  className?: string;
  cellClassName?: string;
  variant?: 'card' | 'light' | 'navy';
  /** Focus the first code cell once it is shown. */
  autoFocus?: boolean;
  /** Show dots instead of digits until the built-in eye icon is tapped. On by default. */
  maskable?: boolean;
  /**
   * Optional controlled override: when provided, hides digits when true and shows them when false
   * (suppressing the built-in eye button so callers can provide their own toggle).
   */
  masked?: boolean;
}

export const OtpInputField = ({
  length = 6,
  value = '',
  onValueChange,
  error = false,
  className,
  cellClassName,
  variant = 'card',
  autoFocus = false,
  maskable = true,
  masked,
}: OtpInputFieldProps) => {
  const [isFocused, setIsFocused] = useState(false);
  // The code stays hidden until the person taps the eye.
  const [isRevealed, setIsRevealed] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handlePress = () => {
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 400);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  const { colors } = useTheme();
  // 'navy' sits on a dark hero surface; 'card' and 'light' follow the theme.
  const isNavy = variant === 'navy';
  // Compact cells: the six-digit row stays well inside a 340pt phone.
  const cellWidth = length >= 6 ? 42 : 52;
  const cellHeight = 46;

  const renderCells = () => {
    const cells = [];
    const safeValue = value || '';

    const isControlledMasked = masked !== undefined;
    const isHidden = isControlledMasked ? masked : maskable && !isRevealed;

    for (let i = 0; i < length; i++) {
      const char = safeValue[i] || '';
      const isCurrentFocus = safeValue.length === i && isFocused;
      const isFilled = Boolean(char);
      const displayChar = isFilled && isHidden ? '•' : char;

      const borderColor = error
        ? colors.destructive
        : isCurrentFocus
          ? colors.primary
          : isNavy
            ? 'rgba(255, 255, 255, 0.22)'
            : isFilled
              ? colors.foreground
              : colors.input;

      cells.push(
        <View
          key={i}
          style={{
            // Cells share the row evenly and shrink on narrow phones instead of overflowing.
            flex: 1,
            maxWidth: cellWidth,
            height: cellHeight,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.md,
            backgroundColor: isNavy
              ? 'rgba(255, 255, 255, 0.08)'
              : error
                ? colors.dangerSoft
                : colors.card,
            borderWidth: isCurrentFocus ? 2 : 1.5,
            borderColor,
          }}
          className={cellClassName}>
          <Text
            style={{
              // A dot sits visually smaller than a digit, so draw it a little larger to keep
              // the filled cells looking the same weight either way.
              fontSize: (length >= 6 ? 19 : 22) + (displayChar === '•' ? 5 : 0),
              fontFamily: fontFamily.bold,
              color: isNavy ? '#FFFFFF' : colors.foreground,
              textAlign: 'center',
              lineHeight: length >= 6 ? 24 : 28,
              includeFontPadding: false,
            }}>
            {displayChar}
          </Text>
        </View>
      );
    }
    return cells;
  };

  const eyeColor = isNavy ? 'rgba(255, 255, 255, 0.8)' : colors.mutedForeground;

  return (
    <View className="w-full flex-row items-center gap-2">
      <Pressable
        accessibilityRole="button"
        className={cn(
          'relative flex-1 flex-row items-center justify-between',
          className,
          'active:opacity-70'
        )}
        onPress={handlePress}>
        <View pointerEvents="none" className="w-full flex-row items-center justify-center gap-2">
          {renderCells()}
        </View>

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onValueChange}
          maxLength={length}
          keyboardType="number-pad"
          accessibilityLabel={`Enter ${length}-digit verification code`}
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: 0.01,
            zIndex: 20,
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
      </Pressable>
      {maskable && masked === undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isRevealed ? 'Hide code' : 'Show code'}
          hitSlop={8}
          onPress={() => setIsRevealed((shown) => !shown)}
          className="h-11 w-11 items-center justify-center rounded-full active:opacity-60">
          {isRevealed ? <EyeOff size={20} color={eyeColor} /> : <Eye size={20} color={eyeColor} />}
        </Pressable>
      ) : null}
    </View>
  );
};

export default OtpInputField;
