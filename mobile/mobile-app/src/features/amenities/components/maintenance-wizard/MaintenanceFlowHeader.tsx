import { Icon } from '@/components/ui/icon';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { X, Wrench } from 'lucide-react-native';
import { getArchetypeMeta } from '../../utils/amenityPresentation';
import { FlowTypePill } from '@/components/ui/FlowTypePill';
import { BackButton } from '@/components/ui/BackButton';

export interface MaintenanceFlowHeaderProps {
  category?: string;
  stepTitle: string;
  stepSubtitle?: string;
  onBack?: () => void;
  onCancel: () => void;
  canGoBack?: boolean;
}

export const MaintenanceFlowHeader: React.FC<MaintenanceFlowHeaderProps> = ({
  category = 'GENERAL',
  stepTitle,
  stepSubtitle,
  onBack,
  onCancel,
  canGoBack = true,
}) => {
  const archetypeMeta = getArchetypeMeta(category);

  const insets = useSafeAreaInsets();

  return (
    <View className="bg-card border-b border-border px-4 pb-3 gap-2"
      style={{ paddingTop: Math.max(insets.top, 12) + 4 }}>
      <View className="min-h-11 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          {/* Always present: on the first step there is no previous step, so
              back leaves the wizard rather than leaving the corner empty. */}
          <BackButton
            onPress={canGoBack && onBack ? onBack : onCancel}
            accessibilityLabel={canGoBack && onBack ? 'Go back to previous step' : 'Go back'}
          />

          <FlowTypePill icon={Wrench} label={archetypeMeta.label || category} />
        </View>

        {canGoBack && onBack ? (
          <TouchableOpacity
            onPress={onCancel}
            activeOpacity={0.7}
            className="size-10 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Cancel maintenance wizard"
          >
            <Icon as={X} size={18} className="text-muted-foreground" />
          </TouchableOpacity>
        ) : null}
      </View>

      <View className="mt-1">
        <Text variant="h3" className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
          {stepTitle}
        </Text>
      </View>
    </View>
  );
};

export default MaintenanceFlowHeader;
