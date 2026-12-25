import { Icon } from '@/components/ui/icon';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { X } from 'lucide-react-native';
import { AmenityArchetype } from '../../types/amenityDomain.types';
import { ARCHETYPE_CATALOG_OPTIONS } from '../../constants/amenityCatalogPresets';
import { cn } from '@/lib/utils';
import { FlowTypePill } from '@/components/ui/FlowTypePill';
import { BackButton } from '@/components/ui/BackButton';

export interface AmenityCreationFlowHeaderProps {
  archetype: AmenityArchetype;
  stepTitle: string;
  stepSubtitle?: string;
  stepIndex: number;
  totalSteps: number;
  isEditing?: boolean;
  onBack?: () => void;
  onCancel: () => void;
}

export const AmenityCreationFlowHeader: React.FC<AmenityCreationFlowHeaderProps> = ({
  archetype,
  stepTitle,
  stepSubtitle,
  stepIndex,
  totalSteps,
  isEditing = false,
  onBack,
  onCancel,
}) => {
  const currentMeta = ARCHETYPE_CATALOG_OPTIONS.find((o) => o.archetype === archetype) || ARCHETYPE_CATALOG_OPTIONS[0];
  const IconComp = currentMeta.icon;

  const insets = useSafeAreaInsets();

  return (
    <View className="bg-card px-4 pb-2 gap-2"
      style={{ paddingTop: Math.max(insets.top, 12) + 4 }}>
      {/* Top action row */}
      <View className="min-h-11 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2 flex-1">
          {/* Step 0 left this corner empty, so the only exit was the X at the
              far right — the one place nobody looks for back. */}
          <BackButton
            onPress={onBack && stepIndex > 0 ? onBack : onCancel}
            accessibilityLabel={onBack && stepIndex > 0 ? 'Go back to previous step' : 'Go back'}
          />

          <View className="flex-1 min-w-0 me-1">
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              numberOfLines={1}
              className="text-base font-semibold text-foreground"
            >
              {isEditing ? 'Edit Amenity' : 'Create Amenity'}
            </Text>
            <Text variant="muted" className="text-2xs font-medium text-muted-foreground mt-0.5">
              Step {stepIndex + 1} of {totalSteps}
            </Text>
          </View>
        </View>

        {/* Active Archetype Badge (Read-only) */}
        <FlowTypePill icon={IconComp} label={currentMeta.label} />

        {/* Cancel / Close button */}
        {stepIndex > 0 ? (
          <TouchableOpacity
            onPress={onCancel}
            activeOpacity={0.7}
            className="ms-2 size-10 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Close creation wizard"
          >
            <Icon as={X} size={18} className="text-muted-foreground" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Step title & subtitle */}
      <View className="mt-1">
        <Text className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
          {stepTitle}
        </Text>
      </View>
    </View>
  );
};

export default AmenityCreationFlowHeader;
