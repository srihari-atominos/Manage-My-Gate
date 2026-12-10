import { useKeyboard } from '@/components/layout/useKeyboard';
/**
 * Amenity Management Phase 6B.2 - Flow Footer
 * Bottom sticky action bar with Back, Next / Proceed CTAs, and total quote preview chip.
 */

import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock } from 'lucide-react-native';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export interface AmenityBookingFlowFooterProps {
  onBack?: () => void;
  onNext: () => void;
  canGoBack?: boolean;
  nextLabel?: string;
  isLastStep?: boolean;
  isHoldStep?: boolean;
  priceTotal?: number;
  currency?: string;
  loading?: boolean;
  disabled?: boolean;
  disabledHint?: string;
}

export const AmenityBookingFlowFooter: React.FC<AmenityBookingFlowFooterProps> = ({
  onBack,
  onNext,
  canGoBack = true,
  nextLabel,
  isLastStep = false,
  isHoldStep = false,
  priceTotal,
  currency = 'INR',
  loading = false,
  disabled = false,
  disabledHint,
}) => {
  // Hidden while the keyboard is open so the field being typed in has room.
  const { keyboardShown } = useKeyboard();
  const insets = useSafeAreaInsets();
  const defaultLabel = isLastStep
    ? 'Done'
    : isHoldStep
    ? 'Create Hold & Proceed'
    : 'Continue';
  const labelText = nextLabel || defaultLabel;

  if (keyboardShown) return null;

  return (
    <View
      className="gap-3 border-t border-border bg-card px-4 pt-3 shadow-md"
      style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
    >
      {/* Optional Price Preview Row */}
      {priceTotal !== undefined && !isLastStep ? (
        <View className="flex-row items-center justify-between">
          <Text variant="muted" className="text-xs font-medium text-muted-foreground">
            Estimated Quote:
          </Text>
          <Text className="text-base font-bold text-foreground" style={TABULAR}>
            {priceTotal === 0 ? 'Free Access' : `${priceTotal} ${currency}`}
          </Text>
        </View>
      ) : null}

      {disabled && disabledHint ? (
        <Text className="text-center text-2xs font-medium text-warning">
          {disabledHint}
        </Text>
      ) : null}

      <View className="flex-row items-center gap-3">
        {canGoBack && onBack ? (
          <Button
            variant="outline"
            onPress={onBack}
            disabled={loading}
            leftIcon={ArrowLeft}
            accessibilityLabel="Back button"
          >
            Back
          </Button>
        ) : null}

        <Button
          variant="default"
          onPress={onNext}
          disabled={disabled || loading}
          loading={loading}
          rightIcon={isHoldStep ? Lock : isLastStep ? CheckCircle2 : ArrowRight}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          className="flex-1"
          accessibilityLabel={labelText}
        >
          {labelText}
        </Button>
      </View>
    </View>
  );
};

export default AmenityBookingFlowFooter;
