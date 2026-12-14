import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ArrowLeft, X, Wrench } from 'lucide-react-native';
import { getArchetypeMeta } from '../../utils/amenityPresentation';
import { FlowTypePill } from '@/components/ui/FlowTypePill';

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
      style={{ paddingTop: Math.max(insets.top, 12) }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          {canGoBack && onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              className="w-11 h-11 rounded-full bg-muted items-center justify-center min-h-[2.75rem] min-w-[2.75rem]"
              accessibilityRole="button"
              accessibilityLabel="Go back to previous step"
            >
              <ArrowLeft size={18} className="text-foreground" />
            </TouchableOpacity>
          ) : null}

          <FlowTypePill icon={Wrench} label={archetypeMeta.label || category} />
        </View>

        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="w-11 h-11 rounded-full bg-muted items-center justify-center min-h-[2.75rem] min-w-[2.75rem]"
          accessibilityRole="button"
          accessibilityLabel="Cancel maintenance wizard"
        >
          <X size={18} className="text-foreground" />
        </TouchableOpacity>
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
