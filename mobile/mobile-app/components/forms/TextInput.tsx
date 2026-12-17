import { splitRequiredLabel } from './requiredLabel';
import React, { forwardRef, isValidElement, useState } from 'react';
import {
  TextInput as RNTextInput,
  TextInputProps as RNTextInputProps,
  View,
  Text,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { cn } from '../../lib/utils';
import { LucideIcon, CheckCircle2, AlertCircle, X } from 'lucide-react-native';
import { ValidationStatus } from '../../src/utils/validation';
import { useTranslation } from '../../src/utils/i18n';
import { AppLoader } from '@/components/ui/AppLoader';
import { DEFAULT_MAX_FONT_SIZE_MULTIPLIER } from '../../src/utils/responsiveTypography';
import { useTheme } from '../../lib/theme/useTheme';

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  required?: boolean;
  error?: string;
  status?: ValidationStatus;
  isValidating?: boolean;
  isValid?: boolean;
  helperText?: string;
  successMessage?: string;
  clearable?: boolean;
  onClear?: () => void;
  leftIcon?: LucideIcon | React.ReactNode;
  rightIcon?: LucideIcon | React.ReactNode;
  rightIconColor?: string;
  onRightIconPress?: () => void;
  containerClassName?: string;
  labelClassName?: string;
  inputClassName?: string;
  errorClassName?: string;
  helperClassName?: string;
  feedbackContainerClassName?: string;
  wrapperStyle?: any;
}

export const TextInput = forwardRef<React.ComponentRef<typeof RNTextInput>, TextInputProps>(
  (
    {
      label,
      required,
      error,
      status = 'idle',
      isValidating = false,
      isValid = false,
      helperText,
      successMessage,
      clearable = false,
      onClear,
      leftIcon,
      rightIcon,
      rightIconColor,
      onRightIconPress,
      containerClassName,
      labelClassName,
      inputClassName,
      errorClassName,
      helperClassName,
      feedbackContainerClassName,
      wrapperStyle,
      className,
      value,
      onFocus,
      onBlur,
      maxFontSizeMultiplier = DEFAULT_MAX_FONT_SIZE_MULTIPLIER,
      ...props
    },
    ref
  ) => {
    const { translateText, t } = useTranslation();
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = useState(false);
    const placeholderColor = colors.subtle;

    const handleFocus = (e: any) => {
      setIsFocused(true);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const target = e?.target;
        if (target && typeof target.scrollIntoView === 'function') {
          setTimeout(() => {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 80);
        }
      }
      if (onFocus) onFocus(e);
    };

    const handleBlur = (e: any) => {
      setIsFocused(false);
      if (onBlur) onBlur(e);
    };

    // Determine effective validation status
    const effectiveStatus: ValidationStatus = error
      ? 'invalid'
      : isValidating
      ? 'validating'
      : isValid || status === 'valid'
      ? 'valid'
      : status;

    const renderIcon = (icon: any, isLeft: boolean) => {
      if (!icon) return null;
      if (isValidElement(icon)) {
        return (
          <View
            pointerEvents={isLeft ? 'none' : undefined}
            style={isLeft ? { marginRight: 12, alignItems: 'center', justifyContent: 'center' } : { marginLeft: 12, alignItems: 'center', justifyContent: 'center' }}
          >
            {icon}
          </View>
        );
      }
      const IconComponent = icon;
      return (
        <View
          pointerEvents={isLeft ? 'none' : (!isLeft && onRightIconPress ? 'auto' : 'none')}
          style={isLeft ? { marginRight: 12, alignItems: 'center', justifyContent: 'center' } : { marginLeft: 12, alignItems: 'center', justifyContent: 'center' }}
        >
          <IconComponent
            size={20}
            color={rightIconColor || colors.mutedForeground}
            onPress={!isLeft ? onRightIconPress : undefined}
          />
        </View>
      );
    };

    // Determine feedback text and color below the input
    let feedbackText: string | undefined = undefined;
    let feedbackType: 'error' | 'incomplete' | 'success' | 'validating' | 'helper' = 'helper';

    if (error) {
      feedbackText = translateText(error);
      feedbackType = 'error';
    } else if (effectiveStatus === 'incomplete' && helperText) {
      feedbackText = translateText(helperText);
      feedbackType = 'incomplete';
    } else if (effectiveStatus === 'validating') {
      feedbackText = helperText ? translateText(helperText) : t('verifying', 'Verifying...');
      feedbackType = 'validating';
    } else if (effectiveStatus === 'valid' && successMessage) {
      feedbackText = translateText(successMessage);
      feedbackType = 'success';
    } else if (helperText) {
      feedbackText = translateText(helperText);
      feedbackType = 'helper';
    }

    const translatedPlaceholder = props.placeholder ? translateText(props.placeholder) : undefined;
    const translatedLabel = label ? translateText(label) : undefined;
    const requiredLabel = splitRequiredLabel(translatedLabel, required);
    const hasFontFamily = Boolean(
      inputClassName &&
        (inputClassName.includes('font-sans') ||
          inputClassName.includes('font-medium') ||
          inputClassName.includes('font-semibold') ||
          inputClassName.includes('font-bold') ||
          inputClassName.includes('font-mono'))
    );

    return (
      <View className={cn('w-full', containerClassName)}>
        {Boolean(translatedLabel) && (
          <View className="mb-2 flex-row items-center justify-between gap-2">
            <Text
              className={cn('min-w-0 flex-1 font-sans text-xs font-semibold text-foreground', labelClassName)}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {requiredLabel.text}
              {requiredLabel.isRequired ? (
                <Text className="font-semibold text-danger"> *</Text>
              ) : null}
            </Text>
            {effectiveStatus === 'valid' && !error && (
              <View className="flex-row items-center gap-1">
                <CheckCircle2 size={14} color={colors.success} />
                <Text className="font-sans text-2xs font-semibold text-success">
                  {t('valid', 'Valid')}
                </Text>
              </View>
            )}
          </View>
        )}

        <View
          style={wrapperStyle}
          className={cn(
            'min-h-[3.25rem] flex-row rounded-2xl border border-input bg-card px-4',
            props.multiline ? 'items-start py-3' : 'items-center',
            props.editable === false && 'bg-muted',
            isFocused && !error && 'border-[1.5px] border-primary',
            effectiveStatus === 'incomplete' && !error && 'border-warning',
            effectiveStatus === 'validating' && 'border-primary',
            effectiveStatus === 'valid' && !error && 'border-success',
            Boolean(error) && 'border-[1.5px] border-danger',
            className
          )}
        >
          {renderIcon(leftIcon, true)}

          <RNTextInput
            ref={ref}
            value={value}
            onFocus={handleFocus}
            onBlur={handleBlur}
            className={cn(
              'min-w-0 flex-1 self-stretch text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none',
              !hasFontFamily && 'font-medium',
              props.multiline ? 'min-h-[5.5rem] py-0' : 'min-h-[2.75rem] py-2',
              inputClassName
            )}
            {...props}
            style={[
              {
                outline: 'none',
                outlineStyle: 'none',
                outlineWidth: 0,
                outlineColor: 'transparent',
                backgroundColor: 'transparent',
                paddingHorizontal: 0,
                paddingVertical: Platform.OS === 'ios' ? 4 : 2,
                textAlign: (props.style as any)?.textAlign || 'left',
                includeFontPadding: false,
                textAlignVertical: props.multiline ? 'top' : 'center',
              } as any,
              props.style,
            ]}
            placeholderTextColor={props.placeholderTextColor ?? placeholderColor}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            accessibilityLabel={props.accessibilityLabel || translatedLabel || translatedPlaceholder}
            accessibilityState={{
              ...props.accessibilityState,
              disabled: props.editable === false,
            }}
            placeholder={translatedPlaceholder}
          />

          {/* Quick Clear Icon */}
          {clearable && Boolean(value) && (
            <TouchableOpacity
              onPress={() => {
                if (onClear) onClear();
                if (props.onChangeText) props.onChangeText('');
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="me-1 h-11 w-11 items-center justify-center rounded-full bg-muted min-h-[2.75rem] min-w-[2.75rem]"
              accessibilityRole="button"
              accessibilityLabel="Clear input"
            >
              <X size={14} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}

          {/* Right Accessories: Spinner, Valid Checkmark, or Custom rightIcon */}
          {isValidating ? (
            <View className="ms-2">
              <AppLoader variant="inline" />
            </View>
          ) : effectiveStatus === 'valid' && !rightIcon && !error ? (
            <View className="ms-2">
              <CheckCircle2 size={20} color={colors.success} />
            </View>
          ) : rightIcon ? (
            onRightIconPress && isValidElement(rightIcon) ? (
              <TouchableOpacity
                onPress={onRightIconPress}
                activeOpacity={0.7}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="button"
              >
                {renderIcon(rightIcon, false)}
              </TouchableOpacity>
            ) : (
              renderIcon(rightIcon, false)
            )
          ) : null}
        </View>

        {/* Feedback / Error / Helper Text */}
        {Boolean(feedbackText) && (
          <View
            className={cn('flex-row items-center gap-2', feedbackContainerClassName || 'mt-2 ms-0.5')}
            accessibilityRole={feedbackType === 'error' ? 'alert' : undefined}
          >
            {feedbackType === 'error' && <AlertCircle size={14} color={colors.danger} />}
            {feedbackType === 'incomplete' && <AlertCircle size={14} color={colors.warning} />}
            {feedbackType === 'success' && <CheckCircle2 size={14} color={colors.success} />}
            <Text
              className={cn(
                'min-w-0 flex-1 font-sans text-xs font-medium',
                feedbackType === 'error' && 'text-danger',
                feedbackType === 'incomplete' && 'text-warning',
                feedbackType === 'success' && 'text-success',
                feedbackType === 'validating' && 'text-primary-ink',
                feedbackType === 'helper' && 'text-muted-foreground',
                errorClassName,
                helperClassName
              )}
            >
              {feedbackText}
            </Text>
          </View>
        )}
      </View>
    );
  }
);

TextInput.displayName = 'TextInput';
