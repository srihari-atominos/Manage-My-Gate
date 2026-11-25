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

  return (
    <View 
      className="bg-card border-b border-border px-4 pb-3 gap-2"
      style={{ paddingTop: Math.max(insets.top, 12) }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2 flex-1 me-2 min-w-0">
          {canGoBack && onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              className="w-9 h-9 rounded-full bg-muted items-center justify-center shrink-0"
              accessibilityRole="button"
              accessibilityLabel="Go back to previous step"
            >
              <ArrowLeft size={18} className="text-foreground" />
            </TouchableOpacity>
          ) : (
            <View className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center shrink-0">
              <Shield size={18} className="text-primary" />
            </View>
          )}

          <View className="bg-secondary px-2.5 py-1 rounded-full border border-border shrink-0">
            <Text className="text-xs font-bold text-secondary-foreground">
              {archetypeMeta.label}
            </Text>
          </View>

          {facilityName ? (
            <Text className="text-xs font-semibold text-muted-foreground shrink min-w-0" numberOfLines={1}>
              • {facilityName}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={onCancel}
          activeOpacity={0.7}
          className="w-9 h-9 rounded-full bg-muted items-center justify-center shrink-0"
          accessibilityRole="button"
          accessibilityLabel="Cancel booking wizard"
        >
          <X size={18} className="text-foreground" />
        </TouchableOpacity>
      </View>

      <View className="mt-1">
        <Text variant="h3" className="text-base sm:text-lg font-bold text-foreground tracking-tight" numberOfLines={1}>
          {stepTitle}
        </Text>
        {stepSubtitle ? (
          <Text variant="muted" className="text-xs sm:text-sm text-muted-foreground mt-0.5 font-normal leading-snug" numberOfLines={2}>
            {stepSubtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

export default AmenityBookingFlowHeader;
