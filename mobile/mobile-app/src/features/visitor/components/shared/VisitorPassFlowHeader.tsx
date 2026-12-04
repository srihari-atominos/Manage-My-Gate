import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ArrowLeft, X, Shield } from 'lucide-react-native';
import { PassTypeKey } from '../../mocks/visitorMocks';
import { useTranslation } from '@/src/utils/i18n';

export interface VisitorPassFlowHeaderProps {
  passType: PassTypeKey;
  stepTitle: string;
  stepSubtitle?: string;
  onBack?: () => void;
  onCancel: () => void;
  canGoBack?: boolean;
}

const PASS_TYPE_LABELS: Record<PassTypeKey, string> = {
  GUEST: 'Guest Pass',
  GROUP: 'Group Visit Pass',
  CAB: 'Cab & Auto Pass',
  DELIVERY: 'Delivery Entry Pass',
  SERVICE: 'Staff & Service Pass',
};

export const VisitorPassFlowHeader: React.FC<VisitorPassFlowHeaderProps> = ({
  passType,
  stepTitle,
  stepSubtitle,
  onBack,
  onCancel,
  canGoBack = true,
}) => {
  const { t, translateText } = useTranslation();

  const insets = useSafeAreaInsets();

  return (
    <View className="bg-card border-b border-border/60 px-4 pb-3.5 gap-2"
      style={{ paddingTop: Math.max(insets.top, 12) }}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 min-w-0 flex-row items-center gap-2">
          {canGoBack && onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              className="h-touch w-touch rounded-xl bg-muted items-center justify-center shrink-0"
              accessibilityRole="button"
              accessibilityLabel={t('go_back', 'Go back')}
            >
              <ArrowLeft size={18} className="text-foreground" />
            </TouchableOpacity>
          ) : (
            <View className="h-touch w-touch rounded-xl bg-primary/10 items-center justify-center shrink-0">
              <Shield size={18} className="text-primary" />
            </View>
          )}

          <View className="bg-secondary px-3 py-1 rounded-full shrink max-w-[200px]">
            <Text numberOfLines={1} className="text-xs font-bold text-secondary-foreground">
              {translateText(PASS_TYPE_LABELS[passType] || 'Visitor Pass')}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="h-touch w-touch rounded-xl bg-muted items-center justify-center shrink-0"
          accessibilityRole="button"
          accessibilityLabel={t('cancel', 'Cancel')}
        >
          <X size={18} className="text-muted-foreground" />
        </TouchableOpacity>
      </View>

      <View className="mt-1">
        <Text accessibilityRole="header" className="text-xl font-bold tracking-tight text-foreground">
          {translateText(stepTitle)}
        </Text>
        {stepSubtitle ? (
          <Text className="text-xs font-medium text-muted-foreground mt-0.5 leading-snug">
            {translateText(stepSubtitle)}
          </Text>
        ) : null}
      </View>
    </View>
  );
};
