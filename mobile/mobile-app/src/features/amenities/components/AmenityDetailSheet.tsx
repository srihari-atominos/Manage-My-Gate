import { AmenityImage, useImageFailed } from './AmenityImage';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { AmenityFacility } from '../types/amenityDomain.types';
import {
  getArchetypeMeta,
  getFacilityStatusMeta,
  formatFacilityPricing,
  formatFacilityOperatingHours,
} from '../utils/amenityPresentation';
import { Sparkles, Users, Timer, DoorOpen, Wrench } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface AmenityDetailSheetProps {
  visible: boolean;
  onClose: () => void;
  amenity: AmenityFacility | any | null;
  onEditClick?: (amenity: AmenityFacility) => void;
  onScheduleMaintenanceClick?: (amenity: AmenityFacility) => void;
}

const DAYS_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AmenityDetailSheet({
  visible,
  onClose,
  amenity,
  onEditClick,
  onScheduleMaintenanceClick,
}: AmenityDetailSheetProps) {
  const { t, translateText } = useTranslation();
  const imageUrl =
    amenity?.imageUrl ||
    (Array.isArray(amenity?.images) && amenity.images.length > 0 ? amenity.images[0] : '');
  // Hooks must run before the early return below, or opening the sheet crashes the screen.
  const [imageFailed, onImageError] = useImageFailed(imageUrl);
  if (!visible || !amenity) return null;

  const archetypeMeta = getArchetypeMeta(amenity.archetype || amenity.type || amenity.category);
  const statusMeta = getFacilityStatusMeta(amenity.status);

  const pricingInfo = formatFacilityPricing(
    amenity.pricingConfig || {
      type: amenity.bookingFee ? 'HOURLY' : 'FREE',
      baseRate: amenity.bookingFee || 0,
      depositAmount: amenity.securityDeposit || 0,
      currency: 'INR',
    }
  );

  const securityDeposit =
    amenity.pricingConfig?.depositAmount ??
    amenity.pricingConfig?.securityDeposit ??
    amenity.securityDeposit ??
    0;

  const slotDuration = amenity.slotDurationMinutes || amenity.bookingRules?.slotDurationMinutes || 60;
  const setupBuffer = amenity.setupBufferMinutes || amenity.bookingRules?.bufferTimeMinutes || 0;
  const advanceDays =
    amenity.bookingRules?.maxAdvanceBookingDays || amenity.bookingRules?.advanceBookingDays || 7;
  const minNoticeHours = amenity.bookingRules?.minNoticeHours || 0;
  const maxHeadcount =
    amenity.maxHeadcountPerReservation || amenity.maxBookingsPerUserPerSlot || 1;
  const capacity = amenity.maxCapacity || amenity.capacity || 1;
  const subRooms: Array<{ id?: string; name: string; capacity?: number }> =
    Array.isArray(amenity.subRooms) && amenity.subRooms.length > 0
      ? amenity.subRooms
      : Array.isArray(amenity.resources)
      ? amenity.resources.map((r: any) => ({
          id: r._id || r.id || r.identifier,
          name: r.name,
          capacity: r.capacity || 1,
        }))
      : [];
  const roomAmenities: string[] = Array.isArray(amenity.roomAmenities)
    ? amenity.roomAmenities
    : [];
  const totalRoomSeats = subRooms.reduce((sum, r) => sum + (Number(r?.capacity) || 0), 0);
  const maxBookingsPerDay = Number(amenity.maxBookingsPerDay) || 0;

  const openDays: number[] =
    amenity.openDays ||
    (Array.isArray(amenity.operatingHours) && amenity.operatingHours.length > 0
      ? amenity.operatingHours.map((oh: any) => oh.dayOfWeek)
      : [0, 1, 2, 3, 4, 5, 6]);

  const requiresApproval =
    Boolean(amenity.requiresApproval) || Boolean(amenity.bookingRules?.requiresApproval);

  const isCancellationEnabled =
    amenity.bookingRules?.isCancellationEnabled ??
    amenity.cancellationPolicy?.allowCancellation ??
    amenity.cancellationPolicy?.isAllowed ??
    false;

  const refundRules =
    amenity.bookingRules?.cancellationRefundRules ||
    (amenity.cancellationPolicy?.cancellationFeePercentage !== undefined
      ? [
          {
            cancelBeforeHours: amenity.cancellationPolicy.freeCancellationHours || 24,
            refundPercentage: 100 - (amenity.cancellationPolicy.cancellationFeePercentage || 0),
          },
        ]
      : []);

  const formattedHours = formatFacilityOperatingHours(
    amenity.operatingHours,
    amenity.timezone || 'UTC'
  );

  const renderArchetypeIcon = () => {
    switch (archetypeMeta.archetype) {
      case 'EXCLUSIVE_HOURLY':
        return <Timer size={12} color="#6366f1" />;
      case 'EVENT_SPACE':
        return <Sparkles size={12} color="#f59e0b" />;
      case 'ROOM_RESOURCE':
        return <DoorOpen size={12} color="#a855f7" />;
      case 'INVENTORY_TOOLS':
        return <Wrench size={12} color="#10b981" />;
      default:
        return <Users size={12} color="#3b82f6" />;
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('facility_master_specifications', 'Facility Master Specifications')}>
      <View className="py-1">
        {/* Amenity Cover Image Banner */}
        {imageUrl && !imageFailed ? (
          <View className="h-44 w-full rounded-2xl overflow-hidden mb-3 border border-border">
            <AmenityImage uri={imageUrl} className="w-full h-full" onError={onImageError} />
          </View>
        ) : null}

        {/* Header Summary Pill */}
        <View className="flex-row items-center justify-between mb-3 bg-card p-3 rounded-xl border border-border">
          <View className="flex-1 me-2">
            <Text className="text-base font-bold text-foreground">{translateText(amenity.name)}</Text>
            <View className="flex-row items-center gap-2 mt-0.5">
              {renderArchetypeIcon()}
              <Text className="text-xs font-semibold text-muted-foreground">
                {translateText(archetypeMeta.label)} • {translateText(amenity.location || 'Community Facilities')}
              </Text>
            </View>
          </View>
          <StatusBadge
            label={statusMeta.label}
            variant={statusMeta.variant}
            dot={statusMeta.pulseDot}
          />
        </View>

        {/* Master Specifications Details */}
        <View className="bg-muted p-4 rounded-2xl mb-4">
          {amenity.code ? (
            <DetailRow label="Facility Code" value={amenity.code} copyable={true} iconName="Tag" />
          ) : null}

          <DetailRow
            label="Pricing Structure"
            value={pricingInfo.displayRate}
            iconName="DollarSign"
          />

          <DetailRow
            label="Security Deposit"
            value={securityDeposit > 0 ? `₹${securityDeposit} (Refundable)` : 'No Deposit Required'}
            iconName="Shield"
          />

          <DetailRow
            label="Capacity Limits"
            value={
              archetypeMeta.archetype === 'ROOM_RESOURCE' && subRooms.length > 0
                ? `${subRooms.length} Room Unit${subRooms.length > 1 ? 's' : ''} (${totalRoomSeats} total seats)`
                : `Max ${capacity} Total (${maxHeadcount} per booking)`
            }
            iconName="Users"
          />

          <DetailRow
            label="Daily Booking Limit"
            value={maxBookingsPerDay > 0 ? `Max ${maxBookingsPerDay} bookings / day` : 'Unlimited'}
            iconName="CalendarCheck"
          />

          <DetailRow
            label="Slot Specs"
            value={
              amenity.pricingConfig?.type === 'DAILY' || amenity.stayMode === 'OVERNIGHT'
                ? 'Full Day / Overnight Stay'
                : `${slotDuration} Min Slot${setupBuffer > 0 ? ` + ${setupBuffer}m Buffer` : ''}`
            }
            iconName="Timer"
          />

          <DetailRow
            label="Advance Booking"
            value={`Up to ${advanceDays} days (Min notice: ${minNoticeHours}h)`}
            iconName="Calendar"
          />

          <DetailRow
            label="Approval Workflow"
            value={requiresApproval ? 'Admin Review Required' : 'Instant Confirmation'}
            iconName="ShieldCheck"
          />

          {archetypeMeta.archetype === 'ROOM_RESOURCE' && subRooms.length > 0 ? (
            <View className="py-2.5 border-b border-border/40">
              <Text className="text-xs text-muted-foreground mb-1.5 font-medium">
                Sub-Rooms ({subRooms.length})
              </Text>
              <View className="gap-1.5">
                {subRooms.map((room, idx) => (
                  <View
                    key={room.id || `${room.name}-${idx}`}
                    className="flex-row items-center justify-between bg-card px-2.5 py-2 rounded-xl border border-border/60"
                  >
                    <Text className="text-xs font-semibold text-foreground">{room.name}</Text>
                    <Text className="text-xs font-medium text-muted-foreground">
                      {room.capacity || 1} {(room.capacity || 1) === 1 ? 'seat' : 'seats'}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {archetypeMeta.archetype === 'ROOM_RESOURCE' && roomAmenities.length > 0 ? (
            <View className="py-2.5 border-b border-border/40">
              <Text className="text-xs text-muted-foreground mb-1.5 font-medium">
                In-Room Equipment
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {roomAmenities.map((item) => (
                  <View
                    key={item}
                    className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20"
                  >
                    <Text className="text-[0.6875rem] font-semibold text-primary capitalize">
                      {String(item).replace(/[_-]/g, ' ')}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Operating Days */}
          <View className="py-3 border-b border-border/40">
            <Text className="text-xs text-muted-foreground mb-2 font-medium">Operating Schedule</Text>
            <View className="flex-row flex-wrap gap-1 mb-2">
              {DAYS_NAMES.map((dayName, idx) => {
                const isOpen = openDays.includes(idx);
                return (
                  <View
                    key={dayName}
                    className={`px-2 py-0.5 rounded-md ${
                      isOpen ? 'bg-primary/10 border border-primary/30' : 'bg-muted'
                    }`}
                  >
                    <Text
                      className={`text-2xs font-bold ${
                        isOpen ? 'text-primary-ink' : 'text-muted-foreground line-through'
                      }`}
                    >
                      {dayName}
                    </Text>
                  </View>
                );
              })}
            </View>
            {formattedHours.slice(0, 3).map((item, idx) => (
              <Text key={idx} className="text-xs text-foreground/80 font-medium">
                • {item.day}: {item.hours}
              </Text>
            ))}
          </View>

          {/* Cancellation Policy Details */}
          <View className="py-2">
            <Text className="text-xs text-muted-foreground mb-1 font-medium">Cancellation & Refund Policy</Text>
            {isCancellationEnabled ? (
              refundRules.length > 0 ? (
                refundRules.map((rule: any, i: number) => (
                  <Text key={i} className="text-xs font-semibold text-foreground">
                    • Cancel ≥ {rule.cancelBeforeHours}h before: {rule.refundPercentage}% refund
                  </Text>
                ))
              ) : (
                <Text className="text-xs text-warning font-medium">
                  Cancellation enabled (Subject to manager approval)
                </Text>
              )
            ) : (
              <Text className="text-xs font-medium text-danger">Cancellation Disabled (No Refunds)</Text>
            )}
          </View>

          {amenity.description ? (
            <DetailRow
              label={t('house_rules_description', 'House Rules & Description')}
              value={translateText(amenity.description)}
              iconName="FileText"
              isLast={true}
            />
          ) : null}
        </View>

        {/* Action CTAs */}
        <View className="flex-row gap-2 mt-1 mb-2">
          {onEditClick ? (
            <Button
              variant="outline"
              onPress={() => {
                onClose();
                onEditClick(amenity);
              }}
              className="flex-1 bg-primary/10 border-primary/20"
            >
              <Text className="text-primary-ink font-bold text-xs">Edit Specs</Text>
            </Button>
          ) : null}
          {onScheduleMaintenanceClick ? (
            <Button
              variant="outline"
              onPress={() => {
                onClose();
                onScheduleMaintenanceClick(amenity);
              }}
              className="flex-1 bg-warning-soft border-warning/20"
            >
              <Text className="text-warning font-bold text-xs">Schedule Upkeep</Text>
            </Button>
          ) : null}
          <Button variant="default" onPress={onClose} className="flex-1">
            <Text className="text-primary-foreground font-bold text-xs">Close</Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}

export default AmenityDetailSheet;
