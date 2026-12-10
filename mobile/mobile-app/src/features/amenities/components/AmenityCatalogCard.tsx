/**
 * AmenityCatalogCard Component
 * Displays an Amenity Facility in the resident discovery catalog with cover image,
 * archetype badge, status pill with live pulsing dot, capacity chips, pricing summary,
 * and Book Now action button.
 * Fully supports AmenityFacility (Phase 6A/6B) and preserves backwards compatibility with legacy Amenity.
 */

import React from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, Image } from 'react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AmenityFacility, AmenityArchetype } from '../types/amenityDomain.types';
import { Amenity } from '../store/amenitySlice';
import {
  getArchetypeMeta,
  getFacilityStatusMeta,
  formatFacilityPricing,
  isFacilityBookable,
} from '../utils/amenityPresentation';
import { PressableScale, useTheme } from '@/lib/theme';
import {
  MapPin,
  Users,
  Clock,
  Timer,
  CalendarCheck,
  Building2,
  Wrench,
  DoorOpen,
  Sparkles,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface AmenityCatalogCardProps {
  amenity: AmenityFacility | Amenity;
  onPress: (amenity: any) => void;
  onBookClick?: (amenityId: string) => void;
}

export function AmenityCatalogCard({
  amenity,
  onPress,
  onBookClick,
}: AmenityCatalogCardProps) {
  const { t, translateText } = useTranslation();
  const { colors } = useTheme();

  // Normalize facility fields
  const facility = amenity as AmenityFacility;
  const legacyAmenity = amenity as Amenity;

  const rawArchetype = facility.archetype || legacyAmenity.type || legacyAmenity.category || 'SHARED_CAPACITY';
  const archetypeMeta = getArchetypeMeta(rawArchetype as AmenityArchetype);

  const rawStatus = String(amenity.status || 'ACTIVE').toUpperCase();
  const statusMeta = getFacilityStatusMeta(rawStatus);
  const bookableCheck = isFacilityBookable(facility);

  // Pricing
  const pricingConfig = facility.pricingConfig;
  const pricingFormatted = pricingConfig
    ? formatFacilityPricing(pricingConfig)
    : {
        displayRate: legacyAmenity.bookingFee ? `₹${legacyAmenity.bookingFee}/slot` : 'Free Access',
        displayDeposit: '',
        pricingTypeLabel: legacyAmenity.pricing?.pricingType || 'hourly',
        isFree: !legacyAmenity.bookingFee,
      };

  // Image
  const imageUrl =
    (Array.isArray(amenity.images) && amenity.images.length > 0 ? amenity.images[0] : null) ||
    legacyAmenity.imageUrl ||
    '';

  // Capacity & specs
  const maxCapacity = facility.maxCapacity || legacyAmenity.capacity || 20;
  const maxHeadcount = facility.maxHeadcountPerReservation;
  const slotDuration = facility.slotDurationMinutes || legacyAmenity.bookingRules?.slotDurationMinutes || 60;

  // Operating Hours string summary
  let hoursDisplay = '08:00 - 22:00';
  if (Array.isArray(facility.operatingHours) && facility.operatingHours.length > 0) {
    const openDay = facility.operatingHours.find((h) => h.isOpen);
    if (openDay) {
      const openTime = (openDay as any).opensAt || (openDay as any).openTime || '08:00';
      const closeTime = (openDay as any).closesAt || (openDay as any).closeTime || '22:00';
      hoursDisplay = `${openTime} - ${closeTime}`;
    }
  } else if (legacyAmenity.openTime && legacyAmenity.closeTime) {
    hoursDisplay = `${legacyAmenity.openTime} - ${legacyAmenity.closeTime}`;
  }

  // Location
  const locationDisplay = legacyAmenity.location || 'Community Facilities';

  const bookLabel =
    rawStatus === 'MAINTENANCE'
      ? t('under_maintenance', 'Under Maintenance')
      : rawStatus === 'INACTIVE' || rawStatus === 'DECOMMISSIONED'
      ? t('facility_inactive', 'Facility Inactive')
      : t('reserve_book_slot', 'Reserve & Book Slot');

  return (
    <View className="mb-4 overflow-hidden rounded-3xl bg-card border border-border/60 shadow-sm">
      {/* 1. Clickable Card Area */}
      <PressableScale
        onPress={() => onPress(amenity)}
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`View ${amenity.name} details`}
      >
        {/* Image-led hero: photo, soft navy scrim, name and availability */}
        <View className="relative h-44 w-full overflow-hidden bg-navy">
          {imageUrl ? (
            <Image accessible={false} source={{ uri: getImageUrl(imageUrl) }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <View className="h-full w-full items-center justify-center opacity-40">
              <Building2 size={40} color={colors.onNavy} />
            </View>
          )}

          {/* Soft navy scrim keeps the overlaid text legible on any photo */}
          <View pointerEvents="none" className="absolute inset-0 bg-navy/20" />
          <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-24 bg-navy/55" />

          {/* Top Badges Row */}
          <View className="absolute inset-x-3 top-3 z-10 flex-row items-center justify-between gap-2">
            {/* Archetype Pill */}
            <View className="min-w-0 shrink flex-row items-center gap-2 rounded-full bg-navy/70 px-3 py-1">
              {rawArchetype === 'INVENTORY_TOOLS' ? (
                <Wrench size={12} color={colors.onNavy} />
              ) : rawArchetype === 'ROOM_RESOURCE' ? (
                <DoorOpen size={12} color={colors.onNavy} />
              ) : (
                <Sparkles size={12} color={colors.onNavy} />
              )}
              <Text className="min-w-0 shrink text-micro font-bold uppercase tracking-widest text-white" numberOfLines={1}>
                {translateText(archetypeMeta.label)}
              </Text>
            </View>

            {/* Status Badge with Live Pulsing Dot */}
            <StatusBadge
              label={statusMeta.label}
              variant={statusMeta.variant}
              dot={statusMeta.pulseDot}
              size="sm"
              className="shrink-0"
            />
          </View>

          {/* Title, location and fee over the scrim */}
          <View className="absolute inset-x-3 bottom-3 z-10 flex-row items-end gap-3">
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-bold tracking-tight text-white" numberOfLines={2}>
                {translateText(amenity.name)}
              </Text>
              <View className="mt-0.5 min-w-0 flex-row items-center gap-1">
                <MapPin size={12} color={colors.onNavy} />
                <Text className="min-w-0 flex-1 text-2xs font-medium text-white/90" numberOfLines={1}>
                  {translateText(locationDisplay)}
                </Text>
              </View>
            </View>
            <View className="shrink-0 flex-row items-center gap-1 rounded-full bg-card px-3 py-1">
              <Text className="text-2xs font-medium text-muted-foreground">{t('fee', 'Fee')}:</Text>
              <Text className="text-2xs font-bold text-foreground">{pricingFormatted.displayRate}</Text>
            </View>
          </View>
        </View>

        {/* 2. Card Content & Metadata Body */}
        <View className="gap-3 p-4 pb-3">
          {/* Optional Description Snippet */}
          {amenity.description ? (
            <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
              {translateText(amenity.description)}
            </Text>
          ) : null}

          {/* Spec Chips Row */}
          <View className="flex-row flex-wrap items-center gap-2">
            {/* Capacity Chip */}
            <View className="flex-row items-center gap-2 rounded-full bg-muted px-3 py-1">
              <Users size={12} color={colors.mutedForeground} />
              <Text className="text-2xs font-semibold text-foreground">
                {t('max', 'Max')} {maxCapacity} {maxHeadcount ? `(Per res: ${maxHeadcount})` : t('persons', 'persons')}
              </Text>
            </View>

            {/* Operating Hours Chip */}
            <View className="flex-row items-center gap-2 rounded-full bg-muted px-3 py-1">
              <Clock size={12} color={colors.mutedForeground} />
              <Text className="text-2xs font-semibold text-foreground">
                {hoursDisplay}
              </Text>
            </View>

            {/* Slot Duration Chip */}
            <View className="flex-row items-center gap-2 rounded-full bg-muted px-3 py-1">
              <Timer size={12} color={colors.mutedForeground} />
              <Text className="text-2xs font-semibold text-foreground">
                {slotDuration}m {t('slots', 'slots')}
              </Text>
            </View>

            {/* Resource Indicator Chip for ROOM_RESOURCE / INVENTORY_TOOLS */}
            {rawArchetype === 'INVENTORY_TOOLS' ? (
              <View className="flex-row items-center gap-2 rounded-full bg-success-soft px-3 py-1">
                <Wrench size={12} color={colors.success} />
                <Text className="text-2xs font-semibold text-success">
                  Tool Checkout
                </Text>
              </View>
            ) : rawArchetype === 'ROOM_RESOURCE' ? (
              <View className="flex-row items-center gap-2 rounded-full bg-info-soft px-3 py-1">
                <DoorOpen size={12} color={colors.info} />
                <Text className="text-2xs font-semibold text-info">
                  Room Resources
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>

      {/* 3. Primary Action Footer CTA */}
      {onBookClick ? (
        <View className="px-4 pb-4">
          <Button
            variant={bookableCheck.canBook ? 'default' : 'outline'}
            size="sm"
            disabled={!bookableCheck.canBook}
            onPress={() => onBookClick(amenity._id)}
            leftIcon={CalendarCheck}
            className="w-full"
            accessibilityRole="button"
            accessibilityLabel={`Book ${amenity.name}`}
          >
            {bookLabel}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

export default AmenityCatalogCard;
