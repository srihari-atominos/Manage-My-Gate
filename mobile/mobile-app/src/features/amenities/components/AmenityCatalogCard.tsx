/**
 * AmenityCatalogCard Component
 * Displays an Amenity Facility in the resident discovery catalog with cover image,
 * archetype badge, status pill with live pulsing dot, capacity chips, pricing summary,
 * and Book Now action button.
 * Fully supports AmenityFacility (Phase 6A/6B) and preserves backwards compatibility with legacy Amenity.
 */

import { AmenityImage } from './AmenityImage';
import React from 'react';
import { getImageUrl } from '@/src/utils/imageUrl';
import { View, Image, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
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
  Wrench,
  DoorOpen,
  Sparkles,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { getAmenityCover } from '../utils/amenityCover';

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

  // Cover art: the facility's own photo when it has one, otherwise
  // bundled photography or a drawn tile keyed to what it is.
  const imageUrl = String(
    (Array.isArray(amenity.images) && amenity.images.length > 0 ? amenity.images[0] : null) ||
      legacyAmenity.imageUrl ||
      ''
  ).trim();
  // A stored photo that fails to load must not leave a blank hero.
  const [remoteCoverFailed, setRemoteCoverFailed] = React.useState(false);
  React.useEffect(() => setRemoteCoverFailed(false), [imageUrl]);
  const coverUri = imageUrl && !remoteCoverFailed ? getImageUrl(imageUrl) : '';
  const cover = getAmenityCover(amenity.name, String(rawArchetype || ''));
  const CoverGlyph = cover.glyph;
  // useId yields colons, which are not legal in an SVG fragment identifier.
  const gradientId = `cover${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;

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
    <View className="mb-4 overflow-hidden rounded-3xl bg-card border border-border shadow-sm">
      {/* 1. Clickable Card Area */}
      <PressableScale
        onPress={() => onPress(amenity)}
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`View ${amenity.name} details`}
      >
        {/* Image-led hero: cover art, graduated scrim, name and availability */}
        <View className="relative h-44 w-full overflow-hidden bg-card-ink">
          {coverUri ? (
            <Image
              accessible={false}
              source={{ uri: coverUri }}
              className="h-full w-full"
              resizeMode="cover"
              onError={() => setRemoteCoverFailed(true)}
            />
          ) : cover.photo ? (
            <Image accessible={false} source={cover.photo} className="h-full w-full" resizeMode="cover" />
          ) : (
            /* No photograph exists for this facility: a drawn duotone tile
               carrying its glyph, rather than an empty grey box. */
            <View className="h-full w-full">
              <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id={`${gradientId}-tile`} cx="76%" cy="16%" rx="78%" ry="96%">
                    <Stop offset="0" stopColor={colors.primary} stopOpacity={0.5} />
                    <Stop offset="0.6" stopColor={colors.primary} stopOpacity={0.12} />
                    <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId}-tile)`} />
              </Svg>
              <View pointerEvents="none" className="absolute -right-5 -top-4 opacity-20">
                <CoverGlyph size={140} color="#FFFFFF" strokeWidth={1.1} />
              </View>
            </View>
          )}

          {/* Graduated scrim keeps the overlaid text legible on any cover */}
          <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={`${gradientId}-scrim`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#14161A" stopOpacity={0.42} />
                <Stop offset="0.38" stopColor="#14161A" stopOpacity={0.1} />
                <Stop offset="0.72" stopColor="#14161A" stopOpacity={0.5} />
                <Stop offset="1" stopColor="#14161A" stopOpacity={0.86} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId}-scrim)`} />
          </Svg>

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
