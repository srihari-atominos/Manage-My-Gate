import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { X } from 'lucide-react-native';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme/useTheme';
import { BackButton } from '@/components/ui/BackButton';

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
      className="bg-card border-b border-border px-4 pb-3"
      style={{ paddingTop: Math.max(insets.top, 12) + 4 }}
    >
      <View className="flex-row items-center gap-3" style={{ minHeight: 44 }}>
        {/* The app's one back affordance. The first step has no previous step,
            so back leaves the flow — which is also what the X did, so the X is
            only kept once the two mean different things. */}
        <BackButton
          onPress={canGoBack && onBack ? onBack : onCancel}
          accessibilityLabel={t('go_back', 'Go back')}
        />

        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          className="min-w-0 flex-1 text-xl font-extrabold tracking-tight text-foreground"
        >
          {translateText(stepTitle)}
        </Text>

        {canGoBack && onBack ? (
          <TouchableOpacity
            onPress={onCancel}
            activeOpacity={0.7}
            className="size-10 shrink-0 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel={t('cancel', 'Cancel')}
          >
            <X size={18} color={colors.mutedForeground} strokeWidth={2.5} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};
