/**
 * Amenity Management Phase 6B.2 - Flow Header
 * Top navigation header with facility archetype badge, step titles, and cancel CTA.
 */

import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ArrowLeft, X, Shield } from 'lucide-react-native';
import { AmenityArchetype } from '../../types/amenityDomain.types';
import { getArchetypeMeta } from '../../utils/amenityPresentation';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';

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
      style={{ paddingTop: Math.max(insets.top, 12) }}
    >
      <View className="flex-row items-center justify-between">
        <View className="me-2 min-w-0 flex-1 flex-row items-center gap-2">
          {canGoBack && onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"
              accessibilityRole="button"
              accessibilityLabel="Go back to previous step"
            >
              <ArrowLeft size={20} color={colors.foreground} />
            </TouchableOpacity>
          ) : (
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Shield size={20} color={colors.primary} />
            </View>
          )}

          <View className="shrink-0 rounded-full bg-secondary px-2.5 py-1">
            <Text className="text-2xs font-bold text-secondary-foreground">
              {archetypeMeta.label}
            </Text>
          </View>

          {facilityName ? (
            <Text className="min-w-0 shrink text-xs font-semibold text-muted-foreground" numberOfLines={1}>
              • {facilityName}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"
          accessibilityRole="button"
          accessibilityLabel="Cancel booking wizard"
        >
          <X size={20} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <View>
        <Text variant="h3" className="text-xl font-bold tracking-tight text-foreground" numberOfLines={1} accessibilityRole="header">
          {stepTitle}
        </Text>
        {stepSubtitle ? (
          <Text variant="muted" className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
            {stepSubtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

export default AmenityBookingFlowHeader;
