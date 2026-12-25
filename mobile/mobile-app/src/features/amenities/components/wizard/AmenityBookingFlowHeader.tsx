/**
 * Amenity Management Phase 6B.2 - Flow Header
 * Top navigation header with facility archetype badge, step titles, and cancel CTA.
 */

import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { X } from 'lucide-react-native';
import { AmenityArchetype } from '../../types/amenityDomain.types';
import { getArchetypeMeta } from '../../utils/amenityPresentation';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { BackButton } from '@/components/ui/BackButton';
import { FlowTypePill } from '@/components/ui/FlowTypePill';

export interface AmenityBookingFlowHeaderProps {
  archetype: AmenityArchetype;
  facilityName?: string;
  stepTitle: string;
  stepSubtitle?: string;
  onBack?: () => void;
  onCancel: () => void;
  canGoBack?: boolean;
}

export const AmenityBookingFlowHeader: React.FC<AmenityBookingFlowHeaderProps> = ({
  archetype,
  facilityName,
  stepTitle,
  stepSubtitle,
  onBack,
  onCancel,
  canGoBack = true,
}) => {
  const archetypeMeta = getArchetypeMeta(archetype);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      className="gap-3 border-b border-border bg-card px-4 pb-3"
      style={{ paddingTop: Math.max(insets.top, 12) + 4 }}
    >
      <View className="min-h-11 flex-row items-center justify-between">
        <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2">
          {/* The first step used to put a decorative shield here and leave the
              only exit as an X on the far right. Back is always present, and on
              the first step it leaves the wizard. */}
          <BackButton
            onPress={canGoBack && onBack ? onBack : onCancel}
            accessibilityLabel={canGoBack && onBack ? 'Go back to previous step' : 'Go back'}
          />

          <FlowTypePill label={archetypeMeta.label} />

          {facilityName ? (
            <Text className="min-w-0 shrink text-xs font-semibold text-muted-foreground" numberOfLines={2}>
              • {facilityName}
            </Text>
          ) : null}
        </View>

        {canGoBack && onBack ? (
          <TouchableOpacity
            onPress={onCancel}
            activeOpacity={0.7}
            className="size-10 shrink-0 items-center justify-center rounded-full bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Cancel booking wizard"
          >
            <X size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View>
        <Text variant="h3" className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
          {stepTitle}
        </Text>
      </View>
    </View>
  );
};

export default AmenityBookingFlowHeader;
