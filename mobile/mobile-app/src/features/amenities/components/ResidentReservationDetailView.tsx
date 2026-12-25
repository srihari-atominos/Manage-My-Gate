/**
 * ResidentReservationDetailView Component - Phase 6C.3
 * Authoritative presentation view for a single AmenityReservation.
 * Renders header, access pass card, reservation details, five orthogonal dimensions,
 * pricing snapshot, and cancellation action.
 */

import { Icon } from '@/components/ui/icon';
import { EnterView } from '@/lib/theme';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Calendar, Users, Clock, Building2, MapPin, AlertCircle, Ban, CalendarClock } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import {
  AmenityReservation,
  AmenityAccessPass,
} from '../types/amenityDomain.types';
import {
  getBookingStatusVariant,
  getPaymentStatusVariant,
  getApprovalStatusVariant,
  getAccessStatusVariant,
  getCompletionStatusVariant,
} from './ResidentReservationCard';
import { ResidentAccessPassCard } from './ResidentAccessPassCard';
import { AmenityPassDetailsModal } from './AmenityPassDetailsModal';
import { ReservationPaymentSection, ReservationPaymentSectionProps } from './ReservationPaymentSection';
import { useTranslation } from '@/src/utils/i18n';
import { QrCode } from 'lucide-react-native';
import {
  formatUtcToLocalDisplay,
  formatTo12Hour,
  formatApprovalStatusLabel,
  formatAccessStatusLabel,
  formatCompletionStatusLabel,
  formatBookingStatusLabel,
  formatPaymentStatusLabel,
} from '../utils/amenityStateHelpers';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface ResidentReservationDetailViewProps {
  reservation: AmenityReservation;
  accessPasses: AmenityAccessPass[];
  onCancelPress?: () => void;
  isCancellable?: boolean;
  /** Opens the "Change time" sheet. */
  onReschedulePress?: () => void;
  /** Balance payment state/actions (from useReservationBalancePayment) */
  payment?: Omit<ReservationPaymentSectionProps, 'reservation'>;
  className?: string;
  testID?: string;
}

const REVIEW_MESSAGES: Record<string, [string, string]> = {
  NO_SHOW: ['amenity_review_no_show', 'You did not check in for this booking. The management is reviewing it and will decide on any refund.'],
  UNPAID_BALANCE: ['amenity_review_unpaid', 'The balance was not paid before the booking started. The management is reviewing it.'],
  OVERDUE_RETURN: ['amenity_review_overdue', 'This item has not been returned on time. Please return it to the gate as soon as possible.'],
};

export function ResidentReservationDetailView({
  reservation,
  accessPasses,
  onCancelPress,
  isCancellable = false,
  onReschedulePress,
  payment,
  className = '',
  testID = 'resident-reservation-detail-view',
}: ResidentReservationDetailViewProps) {
  const { t } = useTranslation();
  const [passModalOpen, setPassModalOpen] = React.useState(false);

  const facilityName = reservation.facilityName || 'Amenity Facility';
  const reservationNumber = reservation.reservationNumber || reservation._id;
  const review = reservation.adminReview?.status === 'PENDING' ? REVIEW_MESSAGES[reservation.adminReview.reason || ''] : null;

  const tz = reservation.facilityTimezone || 'Asia/Kolkata';
  const rawStart =
    reservation.startDateTime ||
    (reservation as any).effectiveStartDateTime ||
    (reservation as any).requestedStartDateTime;
  const rawEnd =
    reservation.endDateTime ||
    (reservation as any).effectiveEndDateTime ||
    (reservation as any).requestedEndDateTime;

  const startDisplayObj = formatUtcToLocalDisplay(rawStart, tz);
  const endDisplayObj = formatUtcToLocalDisplay(rawEnd, tz);

  const startFormatted = startDisplayObj.dateStr
    ? `${startDisplayObj.humanDate || startDisplayObj.dateStr} at ${formatTo12Hour(startDisplayObj.timeStr)}`
    : '';

  const endFormatted = endDisplayObj.dateStr
    ? `${endDisplayObj.humanDate || endDisplayObj.dateStr} at ${formatTo12Hour(endDisplayObj.timeStr)}`
    : '';

  // Calculate duration display
  const durationText = React.useMemo(() => {
    try {
      const start = new Date(reservation.startDateTime).getTime();
      const end = new Date(reservation.endDateTime).getTime();
      if (!isNaN(start) && !isNaN(end) && end > start) {
        const diffMinutes = Math.round((end - start) / (1000 * 60));
        const hours = Math.floor(diffMinutes / 60);
        const mins = diffMinutes % 60;
        if (hours > 0 && mins > 0) return `${hours} hr ${mins} mins`;
        if (hours > 0) return `${hours} hr${hours > 1 ? 's' : ''}`;
        return `${mins} mins`;
      }
    } catch {
      // Presentation only fallback
    }
    return null;
  }, [reservation.startDateTime, reservation.endDateTime]);

  const canCancel =
    Boolean(isCancellable) &&
    Boolean(onCancelPress) &&
    reservation.bookingStatus !== 'CANCELLED' &&
    reservation.bookingStatus !== 'REJECTED' &&
    reservation.completionStatus !== 'COMPLETED' &&
    reservation.completionStatus !== 'NO_SHOW' &&
    reservation.accessStatus !== 'CHECKED_OUT';

  return (
    <ScrollView {...screenScrollProps}
      testID={testID}
      className={`flex-1 bg-background ${className}`}
      contentContainerClassName="px-4 pt-4 pb-28 gap-4"
    >
      {/* 1. Hero Header Card */}
      <EnterView index={0} className="gap-2 rounded-3xl bg-card border border-border p-5 shadow-sm">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 gap-1">
            <Text className="font-bold text-xl text-foreground" numberOfLines={2}>
              {facilityName}
            </Text>
            {reservation.resourceName ? (
              <View className="flex-row items-center gap-2">
                <Icon as={Building2} size={13} className="text-primary" />
                <Text variant="muted" className="text-xs font-semibold text-primary-ink">
                  {reservation.resourceName}
                </Text>
              </View>
            ) : null}
            <Text variant="muted" className="text-xs text-muted-foreground font-mono">
              Ref: {reservationNumber}
            </Text>
          </View>
          <StatusBadge
            label={formatBookingStatusLabel(reservation.bookingStatus)}
            variant={getBookingStatusVariant(reservation.bookingStatus)}
          />
        </View>
      </EnterView>

      {/* Staff review (no-show, unpaid balance, overdue return) */}
      {review ? (
        <View
          testID="reservation-review-notice"
          className="bg-status-warning/10 border border-status-warning/30 p-4 rounded-2xl flex-row items-start gap-3"
        >
          <Icon as={AlertCircle} size={20} className="text-status-warning mt-0.5" />
          <View className="flex-1 gap-1">
            <Text className="text-base font-bold text-foreground">
              {t('amenity_review_title', 'Under review by the management')}
            </Text>
            <Text variant="muted" className="text-xs">
              {t(review[0], review[1])}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Payment: balance due + pay actions, amounts, refunds, deposit */}
      <ReservationPaymentSection reservation={reservation} {...payment} />

      {/* 2. Digital Access Pass Section */}
      <View className="gap-3">
        <ResidentAccessPassCard
          passes={accessPasses}
          reservation={reservation}
          testID="detail-access-pass-card"
        />
        {accessPasses?.length > 0 || reservation.accessStatus === 'PASS_GENERATED' ? (
          <Button
            variant="outline"
            onPress={() => setPassModalOpen(true)}
            className="w-full border-primary/30 bg-primary/5 active:bg-primary/10 flex-row items-center justify-center gap-2"
            accessibilityRole="button"
            accessibilityLabel="Open Pass Details and Share"
          >
            <Icon as={QrCode} size={16} className="text-primary" />
            <Text className="font-bold text-primary-ink text-xs">
              {t('view_full_pass_share', 'Open Pass & Share on WhatsApp')}
            </Text>
          </Button>
        ) : null}
      </View>

      {/* 3. Authoritative Lifecycle States (Five Orthogonal Dimensions) */}
      <EnterView index={1}>
        <DetailSection
          title="Authoritative Lifecycle States"
          iconName="ShieldCheck"
        >
          <DetailRow
            label={t('booking_status', 'Booking Status')}
            value={
              <StatusBadge
                label={formatBookingStatusLabel(reservation.bookingStatus)}
                variant={getBookingStatusVariant(reservation.bookingStatus)}
              />
            }
          />
          <DetailRow
            label={t('payment_status', 'Payment Status')}
            value={
              <StatusBadge
                label={formatPaymentStatusLabel(reservation.paymentStatus)}
                variant={getPaymentStatusVariant(reservation.paymentStatus)}
              />
            }
          />
          <DetailRow
            label={t('approval_status', 'Approval Status')}
            value={
              <StatusBadge
                label={formatApprovalStatusLabel(reservation.approvalStatus)}
                variant={getApprovalStatusVariant(reservation.approvalStatus)}
              />
            }
          />
          <DetailRow
            label={t('access_status', 'Access Status')}
            value={
              <StatusBadge
                label={formatAccessStatusLabel(reservation.accessStatus)}
                variant={getAccessStatusVariant(reservation.accessStatus)}
              />
            }
          />
          <DetailRow
            label={t('completion_status', 'Completion Status')}
            value={
              <StatusBadge
                label={formatCompletionStatusLabel(reservation.completionStatus)}
                variant={getCompletionStatusVariant(reservation.completionStatus)}
              />
            }
            isLast={!reservation.rejectionReason && !reservation.cancellationReason}
          />
          {reservation.rejectionReason ? (
            <DetailRow
              label="Rejection Reason"
              value={reservation.rejectionReason}
              isLast={!reservation.cancellationReason}
            />
          ) : null}
          {reservation.cancellationReason ? (
            <DetailRow
              label="Cancellation Reason"
              value={reservation.cancellationReason}
              isLast={true}
            />
          ) : null}
        </DetailSection>
      </EnterView>

      {/* 4. Reservation Details */}
      <EnterView index={2}>
        <DetailSection
          title="Reservation Details"
          iconName="Calendar"
        >
          <DetailRow label="Start Time" value={startFormatted} />
          <DetailRow label="End Time" value={endFormatted} />
          {durationText ? <DetailRow label="Duration" value={durationText} /> : null}
          <DetailRow label="Headcount" value={`${reservation.headcount} Guests`} />
          <DetailRow label="Quantity" value={`${reservation.quantity} Units`} />
          {reservation.userName ? (
            <DetailRow label="Reserved For" value={reservation.userName} />
          ) : null}
          {reservation.unitId ? (
            <DetailRow label="Unit / Villa" value={reservation.unitId} />
          ) : null}
          {reservation.notes ? (
            <DetailRow label="Notes" value={reservation.notes} isLast={!reservation.guests || reservation.guests.length === 0} />
          ) : null}

          {/* Guest Information */}
          {reservation.guests && reservation.guests.length > 0 ? (
            <View className="mt-2 pt-2 border-t border-border gap-2">
              <Text variant="muted" className="text-xs font-semibold text-foreground">
                Registered Guests ({reservation.guests.length}):
              </Text>
              {reservation.guests.map((guest, idx) => (
                <View key={idx} className="flex-row items-center justify-between py-1">
                  <Text className="text-xs font-medium text-foreground">{guest.name}</Text>
                  {guest.phone ? (
                    <Text variant="muted" className="text-xs text-muted-foreground">{guest.phone}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </DetailSection>
      </EnterView>


      {/* 6. Change time / Cancellation actions */}
      {canCancel && onReschedulePress && ['CONFIRMED', 'PENDING_APPROVAL'].includes(reservation.bookingStatus) ? (
        <View className="mt-2">
          <Button
            variant="outline"
            onPress={onReschedulePress}
            className="w-full flex-row items-center justify-center gap-2 py-4"
            accessibilityRole="button"
            accessibilityLabel="Change time"
          >
            <Icon as={CalendarClock} size={16} className="text-foreground" />
            <Text className="font-bold text-sm text-foreground">Change time</Text>
          </Button>
        </View>
      ) : null}

      {canCancel ? (
        <View className="mt-2">
          <Button
            variant="destructive"
            onPress={onCancelPress}
            className="w-full flex-row items-center justify-center gap-2 py-4"
            accessibilityRole="button"
            accessibilityLabel="Cancel Booking"
          >
            <Icon as={Ban} size={16} className="text-destructive-foreground" />
            <Text className="font-bold text-sm text-destructive-foreground">Cancel Booking</Text>
          </Button>
        </View>
      ) : null}

      {/* Visitor-Management-Aligned Pass Details Modal */}
      <AmenityPassDetailsModal
        visible={passModalOpen}
        reservation={reservation}
        accessPass={accessPasses?.[0] || null}
        onClose={() => setPassModalOpen(false)}
        onCancelPress={onCancelPress}
      />
    </ScrollView>
  );
}

export default ResidentReservationDetailView;
