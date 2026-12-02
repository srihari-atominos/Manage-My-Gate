/**
 * Booking wizard step: when to book. Shows only the windows the server offers for the
 * facility's archetype (slots, event sessions, the full day, an overnight check-in or a
 * loan pickup) and, for stays and loans, how many nights / days.
 */

import React, { useMemo } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Chip } from '@/components/common/Chip';
import { DatePicker } from '@/components/common/DatePicker';
import { QuantitySelector } from '@/components/common/QuantitySelector';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { CalendarX, Clock } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { cn } from '@/lib/utils';
import { AmenityFacility, AmenityAvailabilityResult } from '../../../types/amenityDomain.types';
import { ApiDailySlot } from '../../../services/amenityManagementService';
import { formatBookingWindow } from '../../../utils/amenityStateHelpers';
import { isLoanFacility, isOvernightFacility, maxStayNights } from '../../../utils/amenityBookingWindow';

function formatCompactSlotRange(label?: string): string {
  if (!label) return '';
  const match = label.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*[-–]\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  );
  if (!match) return label;
  const [, h1, m1, p1, h2, m2, p2] = match;
  const t1 = m1 === '00' ? h1 : `${h1}:${m1}`;
  const t2 = m2 === '00' ? h2 : `${h2}:${m2}`;
  const samePeriod = p1.toUpperCase() === p2.toUpperCase();
  return samePeriod
    ? `${t1}–${t2} ${p2.toUpperCase()}`
    : `${t1} ${p1.toUpperCase()}–${t2} ${p2.toUpperCase()}`;
}

export interface DateTimeStepProps {
  facility: AmenityFacility;
  selectedDate: string;
  onDateChange: (date: string) => void;
  slots?: ApiDailySlot[];
  slotsLoading?: boolean;
  selectedSlot: ApiDailySlot | null;
  onSelectSlot: (slot: ApiDailySlot) => void;
  nights: number;
  onNightsChange: (nights: number) => void;
  loanDays: number;
  onLoanDaysChange: (days: number) => void;
  maxLoanDays: number;
  endUtcIso: string;
  availabilityResult?: AmenityAvailabilityResult | null;
  error?: string | null;
}

const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date();
};
const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function DateTimeStep({
  facility,
  selectedDate,
  onDateChange,
  slots,
  slotsLoading = false,
  selectedSlot,
  onSelectSlot,
  nights,
  onNightsChange,
  loanDays,
  onLoanDaysChange,
  maxLoanDays,
  endUtcIso,
  error,
}: DateTimeStepProps) {
  const { t } = useTranslation();
  const tz = facility.timezone || 'Asia/Kolkata';
  const overnight = isOvernightFacility(facility);
  const loan = isLoanFacility(facility);
  const eventMode = facility.archetype === 'EVENT_SPACE' ? facility.bookingMode || 'FULL_DAY' : null;

  const maxDate = useMemo(() => {
    const days = Number(facility.advanceBookingDays) || 0;
    if (!days) return undefined;
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  }, [facility.advanceBookingDays]);

  const dateLabel = overnight
    ? t('amenity_booking_checkin_date', 'Check-in date')
    : loan
      ? t('amenity_booking_pickup_date', 'Pickup date')
      : t('amenity_booking_date', 'Date');

  const windowsTitle = overnight
    ? t('amenity_booking_checkin_time', 'Check-in')
    : loan
      ? t('amenity_booking_pickup_time', 'Pickup time')
      : eventMode === 'SESSION'
        ? t('amenity_booking_sessions', 'Available sessions')
        : eventMode === 'FULL_DAY'
          ? t('amenity_booking_full_day', 'Full day')
          : t('amenity_booking_slots', 'Available time slots');

  const loanOptions = useMemo(() => Array.from({ length: maxLoanDays + 1 }, (_, i) => i), [maxLoanDays]);

  return (
    <View className="gap-4">
      <View>
        <Text variant="large" className="font-bold text-foreground">
          {t('amenity_booking_when_title', 'When would you like to book?')}
        </Text>
        <Text variant="muted" className="text-xs sm:text-sm text-muted-foreground mt-1 font-medium leading-relaxed">
          {t('amenity_booking_when_sub', 'Times are shown in the facility time zone ({tz}).', { tz })}
        </Text>
      </View>

      <View className="bg-card p-4 rounded-2xl border border-border/80 shadow-2xs gap-2">
        <DatePicker
          label={dateLabel}
          value={toDate(selectedDate)}
          onChange={(d) => onDateChange(toYmd(d))}
          minDate={new Date()}
          maxDate={maxDate}
        />
        {facility.advanceBookingDays ? (
          <Text variant="muted" className="text-[11px]">
            {t('amenity_booking_advance_window', 'Bookings open up to {days} day(s) ahead.', { days: facility.advanceBookingDays })}
          </Text>
        ) : null}
      </View>

      <View className="bg-card p-4 rounded-2xl border border-border/80 shadow-2xs gap-3">
        <Text className="font-semibold text-sm text-foreground">{windowsTitle}</Text>
        {slotsLoading ? (
          <View className="gap-2">
            <Skeleton className="h-9 w-full rounded-xl" />
            <Skeleton className="h-9 w-2/3 rounded-xl" />
          </View>
        ) : slots && slots.length > 0 ? (
          <View className="gap-2">
            <View className="flex-row flex-wrap justify-between gap-y-2">
              {slots.map((slot) => {
                const isSelected = selectedSlot?.startUtc === slot.startUtc;
                const hasCapacity =
                  facility.archetype === 'SHARED_CAPACITY' && slot.maxCapacity && slot.maxCapacity > 1;
                const availableUnits = slot.availableUnits ?? 0;
                const isLowCapacity = hasCapacity && availableUnits > 0 && availableUnits <= 10;
                const placesLeft = hasCapacity
                  ? t('amenity_booking_places_left', '{n} left', { n: availableUnits })
                  : null;
                const compactRange = formatCompactSlotRange(slot.label);

                return (
                  <TouchableOpacity
                    key={slot.startUtc}
                    onPress={() => onSelectSlot(slot)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${t('amenity_booking_select_window', 'Select')} ${slot.label}`}
                    className={cn(
                      'w-[48.8%] overflow-hidden rounded-xl border py-2.5 pe-2.5 relative',
                      isSelected
                        ? 'bg-primary/10 border-primary shadow-2xs ps-3.5'
                        : 'bg-card border-border/80 ps-2.5'
                    )}
                  >
                    {isSelected ? (
                      <View className="absolute start-0 top-0 bottom-0 w-1 bg-primary" />
                    ) : null}

                    <View className="flex-row items-center justify-between gap-1.5">
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        className={cn(
                          'text-xs font-bold flex-1 min-w-0',
                          isSelected ? 'text-primary' : 'text-foreground'
                        )}
                      >
                        {compactRange}
                      </Text>

                      {placesLeft ? (
                        <View
                          className={cn(
                            'px-1.5 py-0.5 rounded-md shrink-0',
                            isLowCapacity
                              ? 'bg-amber-500/15'
                              : 'bg-emerald-500/15'
                          )}
                        >
                          <Text
                            numberOfLines={1}
                            className={cn(
                              'text-[10px] font-bold',
                              isLowCapacity
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            )}
                          >
                            {placesLeft}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {compactRange !== slot.label ? (
                      <View className="mt-1 flex-row items-center gap-1 min-w-0">
                        <Clock size={10} className={cn('shrink-0', isSelected ? 'text-primary/80' : 'text-muted-foreground')} />
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}
                          className={cn(
                            'text-[10.5px] font-medium flex-1 min-w-0',
                            isSelected ? 'text-primary/90' : 'text-muted-foreground'
                          )}
                        >
                          {slot.label}
                        </Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedSlot && endUtcIso ? (
              <View className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 flex-row items-center gap-2">
                <Clock size={13} className="text-primary shrink-0" />
                <Text className="text-xs font-semibold text-primary flex-1">
                  {t('amenity_booking_selected', 'Selected')}: {formatBookingWindow(selectedSlot.startUtc, endUtcIso, tz)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <EmptyState
            icon={CalendarX}
            title={t('amenity_booking_no_windows', 'Nothing available on this day')}
            description={t('amenity_booking_no_windows_sub', 'It may be fully booked, closed or past. Try another date.')}
          />
        )}
      </View>

      {overnight && selectedSlot ? (
        <View className="bg-card p-4 rounded-2xl border border-border gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-semibold text-sm text-foreground">{t('amenity_booking_nights', 'Nights')}</Text>
            <QuantitySelector value={nights} min={1} max={maxStayNights(facility)} onChange={onNightsChange} />
          </View>
        </View>
      ) : null}

      {loan && selectedSlot && maxLoanDays > 0 ? (
        <View className="bg-card p-4 rounded-2xl border border-border gap-3">
          <Text className="font-semibold text-sm text-foreground">{t('amenity_booking_return', 'Return')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {loanOptions.map((d) => (
              <Chip
                key={d}
                label={
                  d === 0
                    ? t('amenity_booking_return_same_day', 'Same day')
                    : t('amenity_booking_return_after_days', 'After {n} day(s)', { n: d })
                }
                selected={loanDays === d}
                onPress={() => onLoanDaysChange(d)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

export default DateTimeStep;
