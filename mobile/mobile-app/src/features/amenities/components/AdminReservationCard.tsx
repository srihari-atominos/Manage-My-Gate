import React from 'react';
import { View } from 'react-native';
import { ListCard } from '@/components/ui/ListCard';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { AmenityBooking } from '../store/amenityBookingSlice';
import { formatTimeRange12Hour } from '../utils/amenityStateHelpers';

export interface AdminReservationCardProps {
  booking: AmenityBooking;
  onPress: (booking: AmenityBooking) => void;
  isConflicted?: boolean;
  className?: string;
}

/**
 * AdminReservationCard Component
 * Canonical summary card for Admin Calendar viewing & monitoring.
 * Displays Facility, Resource, Time slot, Resident name, Villa/Unit, Status, Payment status, and Ref ID.
 * Strictly no action/cancel buttons.
 */
export function AdminReservationCard({
  booking,
  onPress,
  isConflicted = false,
  className,
}: AdminReservationCardProps) {
  const { colors } = useTheme();
  if (!booking) return null;

  const isMaintenance = booking.type === 'maintenance';

  const facilityName =
    typeof booking.amenityId === 'object' && booking.amenityId
      ? booking.amenityId.name
      : booking.amenityName || 'Facility';

  const resourceName = booking.resourceName || null;

  const residentName =
    booking.residentName ||
    (typeof booking.userId === 'object' && booking.userId
      ? booking.userId.name || booking.userId.username
      : '') ||
    (booking as any).userName ||
    'Community Resident';

  const villaNum =
    (booking as any).villaNumber ||
    (booking as any).flatNumber ||
    (typeof booking.userId === 'object' && booking.userId
      ? booking.userId.villaNumber || booking.userId.flatNumber || booking.userId.unit
      : '') ||
    'Unit --';

  const timeSlot =
    booking.startTime && booking.endTime
      ? formatTimeRange12Hour(booking.startTime, booking.endTime)
      : booking.startTime || booking.endTime
      ? formatTimeRange12Hour(booking.startTime || booking.endTime)
      : 'All Day';

  // Status mapping
  const getStatus = (): { label: string; variant: StatusVariant } => {
    if (isConflicted) {
      return { label: 'CONFLICT', variant: 'danger' };
    }
    if (isMaintenance) {
      return { label: 'MAINTENANCE', variant: 'warning' };
    }
    const s = String(booking.status || 'CONFIRMED').toUpperCase();
    switch (s) {
      case 'CHECKED_IN':
        return { label: 'CHECKED IN', variant: 'info' };
      case 'COMPLETED':
        return { label: 'COMPLETED', variant: 'neutral' };
      case 'CANCELLED':
      case 'REJECTED':
        return { label: 'CANCELLED', variant: 'danger' };
      case 'PENDING':
        return { label: 'PENDING', variant: 'warning' };
      default:
        return { label: 'CONFIRMED', variant: 'success' };
    }
  };

  // Payment status mapping
  const getPaymentStatus = (): { label: string; variant: StatusVariant } | null => {
    if (isMaintenance) return null;
    const p = String(booking.paymentStatus || 'PAID').toUpperCase();
    switch (p) {
      case 'PARTIALLY_PAID':
        return { label: 'Partially Paid', variant: 'warning' };
      case 'PENDING':
        return { label: 'Pending', variant: 'warning' };
      case 'NOT_REQUIRED':
      case 'NOT_APPLICABLE':
        return { label: 'Not Required', variant: 'neutral' };
      case 'REFUNDED':
        return { label: 'Refunded', variant: 'info' };
      case 'FAILED':
        return { label: 'Failed', variant: 'danger' };
      default:
        return { label: 'Paid', variant: 'success' };
    }
  };

  const status = getStatus();
  const paymentStatus = getPaymentStatus();

  const title = resourceName ? `${facilityName} • ${resourceName}` : facilityName;
  const subtitle = isMaintenance
    ? `${timeSlot} • ${(booking as any).subtitle || 'Maintenance Closure'}`
    : `${timeSlot} • ${residentName} (${villaNum})`;

  const refId =
    booking.reservationNumber ||
    booking.bookingId ||
    (booking._id ? booking._id.slice(-6).toUpperCase() : '------');

  return (
    <ListCard
      title={title}
      subtitle={subtitle}
      leftIcon={isConflicted ? 'AlertTriangle' : isMaintenance ? 'Wrench' : 'CalendarCheck'}
      leftIconBgColor={isConflicted ? colors.dangerSoft : isMaintenance ? colors.warningSoft : colors.infoSoft}
      leftIconColor={isConflicted ? colors.danger : isMaintenance ? colors.warning : colors.info}
      status={{ label: status.label, variant: status.variant }}
      secondaryBadge={paymentStatus ? { label: paymentStatus.label, variant: paymentStatus.variant } : undefined}
      onPress={() => onPress(booking)}
      className={className || 'mb-3'}
    >
      <View className="mt-1 flex-row items-center justify-between gap-3 border-t border-border pt-2.5">
        <Text className="min-w-0 flex-1 font-mono text-2xs font-medium text-muted-foreground" numberOfLines={1}>
          Ref: #{refId}
        </Text>
        {!isMaintenance && (
          <Text className="text-2xs font-medium text-muted-foreground">
            {`${booking.numberOfPersons || booking.guestsCount || 1} Person(s)`}
          </Text>
        )}
      </View>
    </ListCard>
  );
}

export default AdminReservationCard;
