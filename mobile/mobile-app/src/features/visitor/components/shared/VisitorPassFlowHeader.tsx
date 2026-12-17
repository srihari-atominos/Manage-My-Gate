import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ArrowLeft, X } from 'lucide-react-native';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { useTranslation } from '@/src/utils/i18n';
import { brand } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';

export interface VisitorPassFlowHeaderProps {
  passType: PassTypeKey;
  stepTitle: string;
  stepSubtitle?: string;
  onBack?: () => void;
  onCancel: () => void;
  canGoBack?: boolean;
}

// Kept for reference by callers' copy; the header no longer shows a pass-type pill.
export const PASS_TYPE_LABELS: Record<PassTypeKey, string> = {
  GUEST: 'Guest Pass',
  GROUP: 'Group Visit Pass',
  CAB: 'Cab & Auto Pass',
  DELIVERY: 'Delivery Entry Pass',
  SERVICE: 'Staff & Service Pass',
};

export const VisitorPassFlowHeader: React.FC<VisitorPassFlowHeaderProps> = ({
  stepTitle,
  onBack,
  onCancel,
  canGoBack = true,
}) => {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();

  const insets = useSafeAreaInsets();

  return (
    <View
      className="bg-card border-b border-border/60 px-4 pb-3"
      style={{ paddingTop: Math.max(insets.top, 12) }}
    >
      <View className="flex-row items-center gap-3" style={{ minHeight: 44 }}>
        {canGoBack && onBack ? (
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            className="h-11 w-11 rounded-full bg-muted items-center justify-center shrink-0"
            accessibilityRole="button"
            accessibilityLabel={t('go_back', 'Go back')}
          >
            <ArrowLeft size={20} color={colors.foreground} strokeWidth={2.5} />
          </TouchableOpacity>
        ) : null}

        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          className="min-w-0 flex-1 text-xl font-extrabold tracking-tight text-foreground"
        >
          {translateText(stepTitle)}
        </Text>

        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="h-11 w-11 rounded-full bg-card items-center justify-center shrink-0"
          style={{ borderWidth: 1.5, borderColor: brand.orange }}
          accessibilityRole="button"
          accessibilityLabel={t('cancel', 'Cancel')}
        >
          <X size={20} color={brand.orange} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
};
