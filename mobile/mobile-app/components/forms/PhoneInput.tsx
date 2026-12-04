import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  Modal,
  FlatList,
  Pressable,
  TextInput as RNTextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ChevronDown, Check, CheckCircle2, AlertCircle, Search } from 'lucide-react-native';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { cn } from '../../lib/utils';
import { Text } from '../ui/text';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import {
  examplePhone,
  getDefaultPhoneCountry,
  getPhoneCountries,
  getPhoneCountry,
  maxNationalDigits,
  parsePhone,
  phoneLengthStatus,
  type PhoneCountry,
} from '../../src/utils/phone';

export interface PhoneInputProps {
  label?: string;
  required?: boolean;
  /** E.164 (+971501234567) or a bare national number. */
  value?: string;
  /** Emits E.164 when parseable, `+<dial><digits>` while typing, '' when empty. */
  onChangeText?: (fullPhoneNumber: string) => void;
  error?: string;
  placeholder?: string;
  placeholderTextColor?: string;
  containerClassName?: string;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  codeClassName?: string;
  dividerClassName?: string;
  chevronColor?: string;
  showCount?: boolean;
  helperContainerClassName?: string;
  helperClassName?: string;
  feedbackContainerClassName?: string;
  errorClassName?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  style?: any;
  helperText?: string;
  /** ISO country used for bare numbers; defaults to community → device → IN. */
  defaultCountry?: string;
  /** Rendered at the end of the field, e.g. a contact-picker button. */
  rightElement?: React.ReactNode;
  testID?: string;
  /** 'form' matches the standard Input card field; 'glass' is the translucent auth-screen look; 'navy' is dark navy theme. */
  variant?: 'form' | 'glass' | 'navy';
  /** Whether the input is editable. Defaults to true. */
  editable?: boolean;
  wrapperStyle?: any;
}

const buildFullNumber = (digits: string, country: PhoneCountry): string => {
  if (!digits) return '';
  const parsed = parsePhoneNumberFromString(digits, country.code as CountryCode);
  return parsed && parsed.isPossible() ? parsed.number : `${country.dialCode}${digits}`;
};

/**
 * Country marker shown beside the dial code: the ISO code in a small chip.
 * Flag emoji are not used because they do not render on every device and build.
 */
const CountryBadge: React.FC<{ code: string; size?: 'sm' | 'lg'; onNavy?: boolean }> = ({
  code,
  size = 'sm',
  onNavy = false,
}) => (
  <View
    className={cn(
      'items-center justify-center rounded-md',
      size === 'lg' ? 'h-8 w-11' : 'h-6 w-8',
      onNavy ? 'bg-navy-foreground/15' : 'bg-primary/10'
    )}
  >
    <Text
      skipTranslate
      allowFontScaling={false}
      className={cn(
        'font-bold tracking-wide',
        size === 'lg' ? 'text-xs' : 'text-2xs',
        onNavy ? 'text-navy-foreground' : 'text-primary-ink'
      )}
    >
      {code}
    </Text>
  </View>
);

export const PhoneInput: React.FC<PhoneInputProps> = ({
  label = 'Mobile Number',
  required = false,
  value = '',
  onChangeText,
  onFocus,
  error,
  placeholder,
  placeholderTextColor,
  containerClassName,
  className,
  labelClassName,
  inputClassName,
  codeClassName,
  dividerClassName,
  chevronColor,
  showCount = false,
  helperContainerClassName,
  helperClassName,
  feedbackContainerClassName,
  errorClassName,
  onBlur,
  style,
  helperText,
  defaultCountry,
  rightElement,
  testID,
  variant = 'form',
  editable = true,
  wrapperStyle,
}) => {
  const { translateText } = useTranslation();
  const { colors } = useTheme();
  const { dialogMaxWidth } = useResponsive();
  const isGlass = variant === 'glass';
  const isNavy = variant === 'navy';
  const [selectedCountry, setSelectedCountry] = useState<PhoneCountry>(() =>
    getPhoneCountry(defaultCountry || getDefaultPhoneCountry())
  );
  const [nationalNumber, setNationalNumber] = useState('');
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  // Last value we emitted; lets us ignore our own round-trips so typing never flips the country.
  const lastEmitted = useRef<string | null>(null);

  useEffect(() => {
    if (value === lastEmitted.current) return;
    if (!value) {
      setNationalNumber('');
      return;
    }
    const parsed = parsePhone(value, selectedCountry.code);
    setSelectedCountry(getPhoneCountry(parsed.country));
    setNationalNumber(parsed.nationalNumber || value.replace(/\D/g, ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (digits: string, country: PhoneCountry) => {
    const full = buildFullNumber(digits, country);
    lastEmitted.current = full;
    onChangeText?.(full);
  };

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const all = getPhoneCountries();
    if (!q) return all;
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const maxDigits = maxNationalDigits(selectedCountry.code);

  const handleCountrySelect = (country: PhoneCountry) => {
    setSelectedCountry(country);
    setIsPickerVisible(false);
    setSearchQuery('');
    emit(nationalNumber, country);
  };

  const handleNumberChange = (text: string) => {
    // A pasted international number (+44…/0044…) switches the country automatically.
    if (/^\s*(\+|00)/.test(text)) {
      const parsed = parsePhone(text, selectedCountry.code);
      const country = getPhoneCountry(parsed.country);
      setSelectedCountry(country);
      setNationalNumber(parsed.nationalNumber);
      emit(parsed.nationalNumber, country);
      return;
    }
    // +1 allows a trunk "0" some users type before the national number.
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, maxDigits + 1);
    setNationalNumber(cleaned);
    emit(cleaned, selectedCountry);
  };

  const status = phoneLengthStatus(nationalNumber, selectedCountry.code);
  const currentLength = nationalNumber.replace(/^0/, '').length;
  const isComplete = status === 'ok';
  const isIncomplete = status === 'short';
  const isInvalid = status === 'long' || status === 'invalid';

  return (
    <View className={cn('w-full', containerClassName)}>
      {Boolean(label) && (
        <View className="mb-1.5 flex-row items-center justify-between gap-2">
          <Text className={cn('min-w-0 flex-1 text-xs font-semibold text-foreground', labelClassName)}>
            {label}
            {required && !label?.includes('*') && (
              <Text className="text-xs font-semibold text-danger"> *</Text>
            )}
          </Text>
          {showCount && currentLength > 0 && (
            <View className="flex-row items-center gap-1">
              {isComplete ? (
                <View className="flex-row items-center gap-1">
                  <CheckCircle2 size={14} color={colors.success} />
                  <Text className="text-2xs font-semibold text-success">
                    {currentLength} digits
                  </Text>
                </View>
              ) : (
                <Text className="text-2xs font-medium text-warning">
                  {currentLength}/{maxDigits} digits
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      <View
        style={wrapperStyle}
        className={cn(
          'min-h-[52px] flex-row items-center rounded-2xl border px-4',
          isNavy
            ? 'border-white/20 bg-navy'
            : isGlass
            ? 'border-border bg-card/80'
            : 'border-input bg-card',
          !editable && !isNavy && 'bg-muted',
          isFocused && !error && 'border-[1.5px] border-primary',
          (isIncomplete || isInvalid) && !error && !isGlass && !isNavy && !isFocused && 'border-warning',
          isComplete && !error && !isGlass && !isNavy && !isFocused && 'border-success',
          Boolean(error) && 'border-[1.5px] border-danger',
          className
        )}
      >
        {/* Country Picker Trigger */}
        <TouchableOpacity
          onPress={() => setIsPickerVisible(true)}
          disabled={!editable}
          className={cn(
            'min-h-touch flex-row items-center gap-1 border-e me-2.5 pe-2.5',
            isNavy ? 'border-white/20' : 'border-border',
            dividerClassName,
            !editable && 'opacity-80'
          )}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Selected country ${selectedCountry.name}, dial code ${selectedCountry.dialCode}. Tap to change.`}
          testID={testID ? `${testID}-country` : undefined}
        >
          <CountryBadge code={selectedCountry.code} onNavy={isNavy} />
          <Text className={cn('text-sm font-semibold', isNavy ? 'text-navy-foreground' : 'text-foreground', codeClassName)}>
            {selectedCountry.dialCode}
          </Text>
          <ChevronDown
            size={16}
            color={chevronColor || (isNavy ? colors.subtle : colors.mutedForeground)}
          />
        </TouchableOpacity>

        {/* National Number Input */}
        {(() => {
          const hasFontFamily = Boolean(
            inputClassName &&
              (inputClassName.includes('font-sans') ||
                inputClassName.includes('font-medium') ||
                inputClassName.includes('font-semibold') ||
                inputClassName.includes('font-bold') ||
                inputClassName.includes('font-mono'))
          );
          return (
            <RNTextInput
              editable={editable}
              className={cn(
                'min-h-[44px] min-w-0 flex-1 self-stretch py-3 text-sm outline-none focus:outline-none focus-visible:outline-none',
                isNavy ? 'text-navy-foreground' : 'text-foreground',
                !hasFontFamily && 'font-medium',
                !editable && 'opacity-80',
                inputClassName
              )}
              style={[
                {
                  outline: 'none',
                  outlineStyle: 'none',
                  outlineWidth: 0,
                  outlineColor: 'transparent',
                  color: isNavy ? colors.onNavy : undefined,
                  includeFontPadding: false,
                  paddingVertical: 0,
                  textAlignVertical: 'center',
                } as any,
                style,
              ]}
              selectionColor={isNavy ? colors.primary : undefined}
              cursorColor={isNavy ? colors.primary : undefined}
              keyboardType="phone-pad"
              placeholder={placeholder ? translateText(placeholder) : (typeof examplePhone === 'function' ? examplePhone(selectedCountry.code) : undefined) || '99887 76655'}
              placeholderTextColor={placeholderTextColor || colors.subtle}
              value={nationalNumber}
              onFocus={() => {
                setIsFocused(true);
                onFocus?.();
              }}
              onBlur={() => {
                setIsFocused(false);
                onBlur?.();
              }}
              onChangeText={handleNumberChange}
              onKeyPress={(event) => {
                // Keep deletion reliable for controlled phone inputs, especially
                // React Native Web and Android soft keyboards.
                if (event.nativeEvent.key === 'Backspace' && nationalNumber.length > 0) {
                  handleNumberChange(nationalNumber.slice(0, -1));
                }
              }}
              maxLength={maxDigits + 1}
              accessibilityLabel={translateText(label)}
              testID={testID}
            />
          );
        })()}

        {isComplete && !error && !rightElement && (
          <View className="ms-2">
            <CheckCircle2 size={20} color={colors.success} />
          </View>
        )}
        {rightElement ? <View className="ms-2">{rightElement}</View> : null}
      </View>

      {Boolean(error) && (
        <View
          className={cn('mt-1.5 ms-0.5 flex-row items-center gap-1.5', feedbackContainerClassName)}
          accessibilityRole="alert"
        >
          {!isGlass && <AlertCircle size={14} color={colors.danger} />}
          <Text className={cn('min-w-0 flex-1 text-xs font-medium text-danger', errorClassName)}>{error}</Text>
        </View>
      )}

      {!error && isIncomplete && (
        <View className={cn('mt-1.5 ms-0.5 flex-row items-center gap-1', helperContainerClassName)}>
          <Text className={cn('text-xs font-medium text-warning', helperClassName)}>
            Enter {Math.max(0, maxDigits - currentLength)} more digit{Math.max(0, maxDigits - currentLength) !== 1 ? 's' : ''} to complete.
          </Text>
        </View>
      )}

      {!error && isInvalid && (
        <Text className="mt-1.5 ms-0.5 text-xs font-medium text-warning">
          Check this number for {selectedCountry.name}.
        </Text>
      )}

      {!error && !isIncomplete && !isInvalid && Boolean(helperText) && (
        <Text className="mt-1.5 ms-0.5 text-xs font-medium text-muted-foreground">{helperText}</Text>
      )}

      {/* Country Selection Modal */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
        visible={isPickerVisible}
        transparent
        statusBarTranslucent={true}
        animationType="fade"
        onRequestClose={() => {
          setIsPickerVisible(false);
          setSearchQuery('');
        }}
        testID="country-picker-modal"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <Pressable
            className="flex-1 items-center justify-center p-4"
            style={{ backgroundColor: colors.overlay }}
            onPress={() => {
              setIsPickerVisible(false);
              setSearchQuery('');
            }}
          >
            <Pressable
              className="max-h-[480px] w-full rounded-3xl bg-popover p-4 shadow-2xl"
              style={{ maxWidth: Math.min(dialogMaxWidth, 400) }}
              onPress={(e) => e.stopPropagation()}
            >
              <Text className="mb-3 px-1 text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">
                Select Country
              </Text>

              <View className="mb-3 min-h-[48px] flex-row items-center gap-2.5 rounded-full bg-muted px-4">
                <Search size={20} color={colors.mutedForeground} />
                <RNTextInput
                  className="h-full min-w-0 flex-1 p-0 text-sm font-medium text-foreground"
                  style={{ outlineStyle: 'none', includeFontPadding: false, textAlignVertical: 'center' } as any}
                  placeholder={translateText('Search country or code...')}
                  placeholderTextColor={colors.subtle}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCapitalize="none"
                />
              </View>

              <FlatList
                data={filteredCountries}
                keyExtractor={(item) => item.code}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={20}
                windowSize={7}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => handleCountrySelect(item)}
                    className={cn(
                      'mb-1 min-h-[52px] flex-row items-center justify-between rounded-2xl px-3 py-2',
                      selectedCountry.code === item.code ? 'bg-primary/10' : 'active:bg-muted'
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedCountry.code === item.code }}
                  >
                    <View className="min-w-0 flex-1 flex-row items-center">
                      <View className="me-3">
                        <CountryBadge code={item.code} size="lg" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>{item.name}</Text>
                        <Text className="text-xs text-muted-foreground">{item.dialCode}</Text>
                      </View>
                    </View>
                    {selectedCountry.code === item.code && (
                      <Check size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                )}
              />
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

export default PhoneInput;
