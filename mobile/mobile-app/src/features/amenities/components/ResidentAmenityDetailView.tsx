/**
 * ResidentAmenityDetailView Component
 * Authoritative presentation view for facility details, capacity, pricing config,
 * weekly operating hours (in facility IANA timezone), booking rules, associated resources,
 * maintenance alerts, and Book Now action button.
 * Consumed by both ResidentAmenityDetailSheet and the standalone detail route.
 */

import { AmenityImage, useImageFailed } from './AmenityImage';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  AmenityFacility,
  AmenityResource,
} from '../types/amenityDomain.types';
import {
  getArchetypeMeta,
  getFacilityStatusMeta,
  formatFacilityPricing,
  formatFacilityOperatingHours,
  isFacilityBookable,
} from '../utils/amenityPresentation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, useTheme } from '@/lib/theme';
import { AlertTriangle, CalendarCheck, Info } from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface ResidentAmenityDetailViewProps {
  facility: AmenityFacility | null;
  resources?: AmenityResource[];
  onBookClick?: (facilityId: string) => void;
  scrollable?: boolean;
  /** Extra bottom clearance for the sticky action bar (e.g. a floating bottom nav). */
  bottomInset?: number;
}

export function ResidentAmenityDetailView({
  facility,
  resources = [],
  onBookClick,
  scrollable = false,
  bottomInset,
}: ResidentAmenityDetailViewProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const imageUrl =
    Array.isArray(facility?.images) && facility.images.length > 0 ? facility.images[0] : '';
  // Hooks must run before the early return below, or the screen crashes when the facility loads.
  const [imageFailed, onImageError] = useImageFailed(imageUrl);

  if (!facility) {
    return (
      <View className="items-center justify-center gap-2 py-8">
        <Info size={32} color={colors.subtle} />
        <Text className="text-sm font-medium text-muted-foreground">
          Facility information is unavailable.
        </Text>
      </View>
    );
  }

  const archetypeMeta = getArchetypeMeta(facility.archetype);
  const statusMeta = getFacilityStatusMeta(facility.status);
  const bookableCheck = isFacilityBookable(facility);
  const pricingFormatted = formatFacilityPricing(facility.pricingConfig);
  const operatingHoursList = formatFacilityOperatingHours(
    facility.operatingHours,
    facility.timezone
  );

  const isMaintenance = facility.status === 'MAINTENANCE';
  const bookingRules = facility.bookingRules;

  const bookAction = onBookClick ? (
    <Button
      variant={bookableCheck.canBook ? 'default' : 'outline'}
      size="lg"
      disabled={!bookableCheck.canBook}
      onPress={() => onBookClick(facility._id)}
      leftIcon={CalendarCheck}
      className="w-full"
      accessibilityRole="button"
      accessibilityLabel={`Book ${facility.name}`}
    >
      {isMaintenance
        ? 'Under Maintenance'
        : facility.status === 'INACTIVE' || (facility.status as any) === 'DECOMMISSIONED'
        ? 'Facility Inactive'
        : 'Book Now'}
    </Button>
  ) : null;

  const content = (
    <View className="gap-3 py-2 pb-6">
      {/* 1. Hero image with a soft navy scrim */}
      {imageUrl && !imageFailed ? (
        <EnterView index={0} className="h-52 w-full overflow-hidden rounded-3xl bg-navy tablet:h-72">
          <AmenityImage uri={imageUrl} className="h-full w-full" onError={onImageError} />
          <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-16 bg-navy/30" />
        </EnterView>
      ) : null}

      {/* 2. Facility Title & Status */}
      <EnterView index={1} className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Text className="text-xl font-bold tracking-tight text-foreground" accessibilityRole="header">
              {facility.name}
            </Text>
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              <View className="rounded-full bg-primary/10 px-3 py-0.5">
                <Text className="text-micro font-bold uppercase tracking-widest text-primary-ink">
                  {archetypeMeta.label}
                </Text>
              </View>
              <Text className="text-2xs font-medium text-muted-foreground">
                • Timezone: {facility.timezone || 'UTC'}
              </Text>
            </View>
          </View>
          <StatusBadge
            label={statusMeta.label}
            variant={statusMeta.variant}
            dot={statusMeta.pulseDot}
          />
        </View>

        {facility.description ? (
          <Text className="mt-3 text-sm font-medium text-muted-foreground">
            {facility.description}
          </Text>
        ) : null}
      </EnterView>

      {/* 3. Maintenance Warning Banner (when status === 'MAINTENANCE') */}
      {isMaintenance ? (
        <View className="flex-row items-start gap-3 rounded-xl border border-warning/20 bg-warning-soft p-3">
          <AlertTriangle size={16} color={colors.warning} />
          <View className="min-w-0 flex-1">
            <Text className="text-xs font-semibold text-foreground">
              Facility Under Maintenance
            </Text>
            <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
              This amenity is currently undergoing maintenance. Bookings are temporarily paused until work is completed.
            </Text>
          </View>
        </View>
      ) : null}

      {/* 4. Capacity & Booking Characteristics Section */}
      <EnterView index={2}>
        <DetailSection title="Capacity & Slot Timing" iconName="Users" collapsible={false}>
          <DetailRow
            label="Maximum Facility Capacity"
            value={`${facility.maxCapacity} Persons`}
            iconName="Users"
          />
          {facility.maxHeadcountPerReservation ? (
            <DetailRow
              label="Max Headcount Per Booking"
              value={`${facility.maxHeadcountPerReservation} Persons`}
              iconName="UserCheck"
            />
          ) : null}
          <DetailRow
            label="Slot Duration"
            value={`${facility.slotDurationMinutes} Minutes`}
            iconName="Timer"
          />
          {facility.setupBufferMinutes > 0 || facility.teardownBufferMinutes > 0 ? (
            <DetailRow
              label="Operational Buffers"
              value={`${facility.setupBufferMinutes}m setup / ${facility.teardownBufferMinutes}m teardown`}
              iconName="Clock"
              isLast={true}
            />
          ) : null}
        </DetailSection>
      </EnterView>

      {/* 5. Pricing Configuration Section (No client-side calculation) */}
      <EnterView index={3}>
        <DetailSection title="Pricing Configuration" iconName="DollarSign" collapsible={false}>
          <DetailRow
            label="Rate"
            value={pricingFormatted.displayRate}
            iconName="DollarSign"
          />
          <DetailRow
            label="Pricing Model"
            value={facility.pricingConfig?.type || 'FREE'}
            iconName="Tag"
          />
          <DetailRow
            label="Security Deposit"
            value={pricingFormatted.displayDeposit}
            iconName="ShieldCheck"
          />
          {facility.pricingConfig?.taxRate ? (
            <DetailRow
              label="Tax Rate"
              value={`${facility.pricingConfig.taxRate}%`}
              iconName="Percent"
              isLast={true}
            />
          ) : null}
        </DetailSection>
      </EnterView>

      {/* 6. Operating Hours Section (In facility IANA timezone) */}
      <EnterView index={4}>
        <DetailSection
          title={`Operating Schedule (${facility.timezone || 'UTC'})`}
          iconName="Clock"
          collapsible={true}
          defaultExpanded={true}
        >
          {operatingHoursList.map((entry, idx) => (
            <DetailRow
              key={entry.day}
              label={entry.day}
              value={entry.hours}
              iconName="Calendar"
              isLast={idx === operatingHoursList.length - 1}
            />
          ))}
        </DetailSection>
      </EnterView>

      {/* 7. Booking Rules Section */}
      {bookingRules ? (
        <EnterView index={5}>
          <DetailSection title="Reservation Rules & Policies" iconName="ShieldCheck" collapsible={true}>
            <DetailRow
              label="Approval Required"
              value={bookingRules.requiresApproval ? 'Yes (Supervisor Review)' : 'No (Instant)'}
              iconName="FileCheck"
            />
            <DetailRow
              label="Advance Booking Limit"
              value={`Up to ${bookingRules.maxAdvanceBookingDays} Days in Advance`}
              iconName="Calendar"
            />
            <DetailRow
              label="Minimum Advance Notice"
              value={`${bookingRules.minNoticeHours} Hours`}
              iconName="Clock"
            />
            <DetailRow
              label="Cancellation Notice Window"
              value={`${bookingRules.cancelNoticeHours} Hours before start`}
              iconName="AlertCircle"
            />
            {bookingRules.maxActiveReservationsPerResident ? (
              <DetailRow
                label="Active Bookings Per Resident"
                value={`Max ${bookingRules.maxActiveReservationsPerResident} concurrent`}
                iconName="Layers"
                isLast={true}
              />
            ) : null}
          </DetailSection>
        </EnterView>
      ) : null}

      {/* 8. Available Resources Section (for ROOM_RESOURCE or INVENTORY_TOOLS) */}
      {(facility.archetype === 'ROOM_RESOURCE' || facility.archetype === 'INVENTORY_TOOLS') ? (
        <EnterView index={6}>
          <DetailSection
            title={facility.archetype === 'INVENTORY_TOOLS' ? 'Inventory Assets & Stock' : 'Room Resources'}
            iconName={facility.archetype === 'INVENTORY_TOOLS' ? 'Wrench' : 'DoorOpen'}
            collapsible={false}
          >
            {resources.length === 0 ? (
              <View className="items-center justify-center px-2 py-3">
                <Text variant="muted" className="text-center text-xs font-medium text-muted-foreground">
                  No active {facility.archetype === 'INVENTORY_TOOLS' ? 'assets' : 'rooms'} currently listed for this facility.
                </Text>
              </View>
            ) : (
              resources.map((res, index) => (
                <DetailRow
                  key={res._id || res.identifier || `res-${index}`}
                  label={`${res.identifier ? `${res.identifier} - ` : ''}${res.name}`}
                  value={
                    <View className="flex-row items-center gap-2">
                      <StatusBadge
                        label={res.assetState || 'AVAILABLE'}
                        variant={res.assetState === 'AVAILABLE' ? 'success' : 'warning'}
                      />
                      {res.totalBulkStock > 1 ? (
                        <Text className="text-2xs font-semibold text-muted-foreground">
                          (Qty: {res.totalBulkStock})
                        </Text>
                      ) : null}
                    </View>
                  }
                  iconName={facility.archetype === 'INVENTORY_TOOLS' ? 'Tool' : 'DoorClosed'}
                  isLast={index === resources.length - 1}
                />
              ))
            )}
          </DetailSection>
        </EnterView>
      ) : null}

      {/* 9. Primary Action Button (inline when embedded; sticky bar when the view owns the scroll) */}
      {bookAction && !scrollable ? <View className="pt-2">{bookAction}</View> : null}
    </View>
  );

  if (scrollable) {
    return (
      <View className="flex-1">
        <ScrollView {...screenScrollProps} className="flex-1" contentContainerClassName="pb-6" showsVerticalScrollIndicator={false}>
          <ResponsiveContainer size="reading">{content}</ResponsiveContainer>
        </ScrollView>
        {bookAction ? (
          <View
            className="border-t border-border bg-card shadow-md"
            style={{ paddingBottom: bottomInset ?? Math.max(insets.bottom, 12) }}
          >
            <ResponsiveContainer size="reading" className="pt-3">
              {bookAction}
            </ResponsiveContainer>
          </View>
        ) : null}
      </View>
    );
  }

  return content;
}

export default ResidentAmenityDetailView;
