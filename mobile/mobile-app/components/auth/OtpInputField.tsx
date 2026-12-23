import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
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
  /**
   * Hide the typed digits behind dots, the way a password field does. The real code is still
   * held in `value`; only what the cells draw changes, so paste and auto-fill keep working.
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
  masked = false,
}: OtpInputFieldProps) => {
  const [isFocused, setIsFocused] = useState(false);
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

    for (let i = 0; i < length; i++) {
      const char = safeValue[i] || '';
      const isCurrentFocus = safeValue.length === i && isFocused;
      const isFilled = Boolean(char);
      const displayChar = isFilled && masked ? '•' : char;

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
          className={cellClassName}
        >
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
            }}
          >
            {displayChar}
          </Text>
        </View>
      );
    }
    return cells;
  };

  return (
    <Pressable
      accessibilityRole="button"
      className={cn('flex-row items-center justify-between relative w-full', className, 'active:opacity-70')}
      onPress={handlePress}
    >
      <View pointerEvents="none" className="flex-row items-center justify-center w-full gap-2">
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
  );
};

export default OtpInputField;
