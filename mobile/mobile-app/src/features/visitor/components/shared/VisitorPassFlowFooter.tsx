import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface VisitorPassFlowFooterProps {
  onBack?: () => void;
  onNext: () => void;
  canGoBack?: boolean;
  nextLabel?: string;
  isLastStep?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export const VisitorPassFlowFooter: React.FC<VisitorPassFlowFooterProps> = ({
  onBack,
  onNext,
  canGoBack = true,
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
      className="bg-card border-t border-border/60 px-4 pt-3 flex-row items-center gap-3 z-30"
    >
      {canGoBack && onBack ? (
        <Button
          variant="outline"
          onPress={onBack}
          disabled={loading}
          className="px-4"
        >
          <ArrowLeft size={16} className="text-foreground shrink-0" />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            className="font-semibold text-foreground text-sm"
          >
            {t('back', 'Back')}
          </Text>
        </Button>
      ) : null}

      <Button
        variant={isLastStep ? "default" : "continue"}
        onPress={onNext}
        disabled={disabled || loading}
        loading={loading}
        className="flex-1 px-4"
      >
        <Text
          numberOfLines={1}
          className={`font-bold text-base flex-1 text-center ${isLastStep ? 'text-primary-foreground' : 'text-foreground'}`}
        >
          {labelText}
        </Text>
        {isLastStep ? (
          <CheckCircle2 size={16} className="text-primary-foreground shrink-0" />
        ) : (
          <ArrowRight size={16} className="text-foreground shrink-0" />
        )}
      </Button>
    </View>
  );
};

export default VisitorPassFlowFooter;
