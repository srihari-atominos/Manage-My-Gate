import React, { forwardRef, useState } from 'react';
import { Platform, View, Text } from 'react-native';
import { TextInput, TextInputProps } from './TextInput';
import { Eye, EyeOff, Check, X } from 'lucide-react-native';
import { validatePassword } from '../../src/utils/validation';
import { useTranslation } from '../../src/utils/i18n';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';

export interface PasswordInputProps extends TextInputProps {
  showRequirements?: boolean;
  confirmValue?: string;
}

export const PasswordInput = forwardRef<any, PasswordInputProps>(
  ({ showRequirements = false, confirmValue, value, ...props }, ref) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const [isSecure, setIsSecure] = useState(true);

    const stringVal = typeof value === 'string' ? value : '';
    const { requirements } = validatePassword(stringVal);

    const requirementChips = [
      { key: 'length', met: requirements.length, label: t('req_8_chars', '8+ chars') },
      { key: 'uppercase', met: requirements.uppercase, label: t('req_uppercase', 'Uppercase') },
      { key: 'lowercase', met: requirements.lowercase, label: t('req_lowercase', 'Lowercase') },
      { key: 'number', met: requirements.number, label: t('req_number', 'Number') },
    ];

    // Confirm match check
    const isConfirmMismatch =
      confirmValue !== undefined && stringVal.length > 0 && stringVal !== confirmValue;

    // Fix for Chrome [DOM] Password field is not contained in a form violation on Web
    const FormWrapper = Platform.OS === 'web' ? ('form' as any) : View;

    return (
      <View className="w-full">
        <FormWrapper style={Platform.OS === 'web' ? { width: '100%', margin: 0, padding: 0 } : undefined}>
          <TextInput
            ref={ref}
            value={value}
            secureTextEntry={isSecure}
            rightIcon={isSecure ? EyeOff : Eye}
            onRightIconPress={() => setIsSecure(!isSecure)}
            autoComplete={Platform.select({ web: 'current-password', default: 'password' })}
            textContentType="password"
            importantForAutofill="yes"
            accessibilityLabel={props.label || t('password', 'Password')}
            error={isConfirmMismatch ? t('passwords_not_match', 'Passwords do not match.') : props.error}
            {...props}
          />
        </FormWrapper>

        {showRequirements && Boolean(stringVal) && (
          <View className="mt-2 flex-row flex-wrap gap-1.5">
            {requirementChips.map((chip) => (
              <View
                key={chip.key}
                className={cn(
                  'flex-row items-center gap-1 rounded-md px-2 py-1',
                  chip.met ? 'bg-success-soft' : 'bg-muted'
                )}
              >
                {chip.met ? (
                  <Check size={12} color={colors.success} />
                ) : (
                  <X size={12} color={colors.mutedForeground} />
                )}
                <Text
                  className={cn(
                    'font-sans text-2xs font-medium',
                    chip.met ? 'text-success' : 'text-muted-foreground'
                  )}
                >
                  {chip.label}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';
