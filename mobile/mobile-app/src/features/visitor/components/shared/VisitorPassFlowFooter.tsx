import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ArrowRight } from 'lucide-react-native';
import { HoldToConfirmButton } from '@/components/ui/HoldToConfirmButton';
import { useTranslation } from '@/src/utils/i18n';

export interface VisitorPassFlowFooterProps {
  /** Kept for callers; going back is handled by the flow header's back arrow. */
  onBack?: () => void;
  onNext: () => void;
  canGoBack?: boolean;
  nextLabel?: string;
  isLastStep?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export const VisitorPassFlowFooter: React.FC<VisitorPassFlowFooterProps> = ({
  onNext,
  nextLabel,
  isLastStep = false,
  loading = false,
  disabled = false,
}) => {
  const insets = useSafeAreaInsets();
  const { t, translateText } = useTranslation();
  const defaultNextLabel = isLastStep ? t('generate_visitor_pass', 'Generate Pass') : t('continue', 'Continue');
  const labelText = nextLabel ? translateText(nextLabel) : defaultNextLabel;

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
      className="bg-card border-t border-border px-4 pt-3 flex-row items-center gap-3 z-30"
    >
      {/* No Back button here: the header's back arrow already does the same thing. */}
      {isLastStep ? (
        <HoldToConfirmButton
          label={nextLabel ? labelText : t('hold_to_generate_pass', 'Hold to Generate Pass')}
          holdingLabel={t('keep_holding', 'Keep holding…')}
          onConfirm={onNext}
          loading={loading}
          disabled={disabled}
        />
      ) : (
        <Button
          variant="default"
          onPress={onNext}
          disabled={disabled || loading}
          loading={loading}
          className="flex-1 px-4"
        >
          <Text numberOfLines={1} className="font-bold text-base shrink text-center text-primary-foreground">
            {labelText}
          </Text>
          <Icon as={ArrowRight} size={16} className="text-primary-foreground shrink-0" />
        </Button>
      )}
    </View>
  );
};

export default VisitorPassFlowFooter;
