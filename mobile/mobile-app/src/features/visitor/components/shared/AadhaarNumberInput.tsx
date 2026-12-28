import React from 'react';
import { CreditCard } from 'lucide-react-native';
import { TextInput, type TextInputProps } from '@/components/forms/TextInput';
import { formatAadhaarInput, isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';

export interface AadhaarNumberInputProps
  extends Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType' | 'maxLength'> {
  value?: string;
  onChangeText: (formatted: string) => void;
  showInlineValidation?: boolean;
}

/**
 * Reusable Aadhaar input backed by the catalog TextInput.
 * Formats digits as "XXXX XXXX XXXX" while typing (max 12 digits).
 */
export const AadhaarNumberInput = React.forwardRef<any, AadhaarNumberInputProps>(
  (
    {
      label = 'Aadhaar Number',
      placeholder = '1234 5678 9012',
      value = '',
      onChangeText,
      required = false,
      error,
      helperText,
      showInlineValidation = true,
      leftIcon = CreditCard,
      ...rest
    },
    ref
  ) => {
    const digits = normalizeAadhaar(value);
    const derivedError =
      error ||
      (showInlineValidation && digits.length > 0 && !isValidAadhaar(digits)
        ? 'Aadhaar number must contain exactly 12 digits'
        : undefined);

    return (
      <TextInput
        ref={ref}
        label={label}
        placeholder={placeholder}
        value={formatAadhaarInput(value)}
        onChangeText={(raw) => onChangeText(formatAadhaarInput(raw))}
        keyboardType="number-pad"
        maxLength={14}
        required={required}
        error={derivedError}
        helperText={helperText}
        leftIcon={leftIcon}
        inputClassName="font-mono text-sm"
        {...rest}
      />
    );
  }
);

AadhaarNumberInput.displayName = 'AadhaarNumberInput';

export default AadhaarNumberInput;
