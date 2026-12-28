/**
 * Amenity Management - Unified Page 2: Review, Pricing & Payment Checkout Step
 * Consolidates Reservation Summary, Hold Countdown Timer, Authoritative Server Pricing Breakdown,
 * and Payment Method Selection (Wallet / Razorpay / Free / Staff) into a single decisive checkout screen.
 */

import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { RadioGroup } from '@/components/forms/RadioGroup';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Clock, RotateCcw, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import {
  AmenityFacility,
  AmenityResource,
  AmenityHoldState,
  AmenityAmountSchedule,
  AmenityPricingSnapshot,
} from '../../../types/amenityDomain.types';
import { getArchetypeMeta } from '../../../utils/amenityPresentation';
import type { BookingPaymentMethod } from '../../../hooks/useAmenityBookingWizard';

export interface AmenityBookingCheckoutStepProps {
  facility: AmenityFacility;
  selectedResource: AmenityResource | null;
  windowLabel: string;
  headcount: number;
  quantity: number;
  notes?: string;
  activeHold: AmenityHoldState | null;
  holdRemainingSeconds: number;
  isHoldExpired: boolean;
  schedule: AmenityAmountSchedule | null;
  pricingSnapshot: AmenityPricingSnapshot | null;
  currency?: string;
  paymentMethod: BookingPaymentMethod;
  onPaymentMethodChange: (method: BookingPaymentMethod) => void;
  balance: number;
  isRazorpayConfigured?: boolean;
  onOpenTopUp: () => void;
  onConfirm: () => void;
  onRestartBooking: () => void;
  confirming?: boolean;
  error?: string | null;
  staffBookingFor?: string | null;
}

const money = (n: number, currency: string) =>
  `₹${Number(n || 0).toLocaleString('en-IN')}${currency && currency !== 'INR' ? ` ${currency}` : ''}`;

export const AmenityBookingCheckoutStep: React.FC<AmenityBookingCheckoutStepProps> = ({
  facility,
  selectedResource,
  windowLabel,
  headcount,
  quantity,
  notes,
  activeHold,
  holdRemainingSeconds,
  isHoldExpired,
  schedule,
  pricingSnapshot,
  currency = 'INR',
  paymentMethod,
  onPaymentMethodChange,
  balance,
  isRazorpayConfigured = false,
  onOpenTopUp,
  onConfirm,
  onRestartBooking,
  confirming = false,
  error,
  staffBookingFor = null,
}) => {
  const { t } = useTranslation();
  const archetypeMeta = getArchetypeMeta(facility.archetype);
  const isTool = facility.archetype === 'INVENTORY_TOOLS';
  const requiresApproval = facility.bookingRules?.requiresApproval;

  const dueNow = Number(schedule?.dueNowAmount || 0);
  const isStaffBooking = Boolean(staffBookingFor);
  const balanceLater = isStaffBooking ? 0 : Number(schedule?.balanceAmount || 0);
  const deposit = Number(schedule?.depositAmount || 0);
  const mustPayNow = !isStaffBooking && dueNow > 0;
  const walletShort = mustPayNow && paymentMethod === 'WALLET' && balance < dueNow;

  const minutes = Math.floor(holdRemainingSeconds / 60);
  const seconds = holdRemainingSeconds % 60;
  const countdown = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isOnlineAvailable = isRazorpayConfigured !== false;
  const methodOptions = [
    {
      value: 'WALLET',
      label: t('amenity_booking_pay_wallet', 'Digital Wallet'),
      description: t('amenity_booking_pay_wallet_balance', 'Balance: {amount}', { amount: money(balance, currency) }),
    },
    ...(isOnlineAvailable
      ? [
          {
            value: 'RAZORPAY',
            label: t('amenity_booking_pay_online', 'Online Payment (UPI, Cards)'),
            description: t('amenity_booking_pay_online_sub', 'Google Pay, PhonePe, Paytm, UPI, Cards'),
          },
        ]
      : []),
  ];

  const ctaLabel = isHoldExpired
    ? t('amenity_booking_hold_expired', 'Hold expired')
    : !mustPayNow
      ? t('amenity_booking_confirm_cta', 'Confirm booking')
      : paymentMethod === 'RAZORPAY'
        ? t('amenity_booking_pay_online_cta', 'Click to Pay {amount} Online (GPay / PhonePe / UPI)', {
            amount: money(dueNow, currency),
          })
        : t('amenity_booking_pay_wallet_cta', 'Pay {amount} from wallet', { amount: money(dueNow, currency) });

  return (
    <View className="gap-5 pb-6">
      {/* 1. Hold Timer Banner */}
      {activeHold ? (
        <View
          className={`p-4 rounded-2xl border ${
            isHoldExpired ? 'bg-destructive/10 border-destructive/30' : 'bg-primary/10 border-primary/30'
          }`}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon as={Clock} size={18} className={isHoldExpired ? 'text-destructive' : 'text-primary'} />
              <Text className={`font-bold text-xs ${isHoldExpired ? 'text-destructive' : 'text-primary-ink'}`}>
                {isHoldExpired
                  ? t('amenity_booking_hold_expired', 'Hold expired')
                  : t('amenity_booking_hold_active', 'Your time is held')}
              </Text>
            </View>
            <Text
              className={`font-mono font-bold text-sm ${isHoldExpired ? 'text-destructive' : 'text-primary'}`}
              accessibilityLabel={t('amenity_booking_hold_countdown', 'Hold time remaining')}
            >
              {isHoldExpired ? '00:00' : countdown}
            </Text>
          </View>
          {isHoldExpired ? (
            <Button variant="outline" size="sm" onPress={onRestartBooking} className="self-start mt-3 flex-row gap-2">
              <Icon as={RotateCcw} size={14} className="text-foreground" />
              <Text className="text-xs font-semibold text-foreground">
                {t('amenity_booking_pick_again', 'Choose a new time')}
              </Text>
            </Button>
          ) : null}
        </View>
      ) : null}

      {/* 2. Reservation Overview */}
      <DetailSection title={t('amenity_booking_overview', 'Reservation Overview')}>
        <DetailRow label={t('facility', 'Facility')} value={facility.name} />
        <DetailRow
          label={t('archetype', 'Category')}
          value={<StatusBadge label={archetypeMeta.label} variant="neutral" />}
        />
        {selectedResource && (
          <DetailRow
            label={isTool ? t('equipment', 'Equipment') : t('room', 'Room')}
            value={selectedResource.name}
          />
        )}
        <DetailRow label={t('schedule', 'Schedule')} value={windowLabel} />
        <DetailRow
          label={isTool ? t('quantity', 'Quantity') : t('party_size', 'Party Size')}
          value={isTool ? `${quantity} item(s)` : `${headcount} guest(s)`}
        />
        {notes ? <DetailRow label={t('notes', 'Notes')} value={notes} isLast /> : null}
      </DetailSection>

      {/* Staff Booking Notice */}
      {isStaffBooking ? (
        <View testID="staff-booking-notice" className="bg-status-info/10 border border-status-info/30 p-4 rounded-2xl gap-1">
          <Text className="text-base font-bold text-foreground">
            {t('amenity_booking_staff_for', 'Booking for {name}', { name: staffBookingFor })}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('amenity_booking_staff_free', 'Bookings made by amenity staff are free of charge and confirmed straight away.')}
          </Text>
        </View>
      ) : null}

      {/* Approval Required Warning */}
      {requiresApproval && (
        <View className="p-4 rounded-2xl bg-warning-soft border border-warning/20 flex-row items-center gap-3">
          <Icon as={AlertCircle} size={20} className="text-warning shrink-0" />
          <View className="flex-1">
            <Text className="text-xs font-bold text-warning">
              {t('approval_required', 'Requires Community Approval')}
            </Text>
            <Text className="text-2xs text-warning mt-0.5">
              {t('approval_required_desc', 'Your booking will be reviewed by community management before access passes are released.')}
            </Text>
          </View>
        </View>
      )}

      {/* 3. Amounts & Pricing Breakdown */}
      <DetailSection title={t('amenity_booking_amounts', 'Price & Payment Details')}>
        {schedule ? (
          <>
            <DetailRow
              label={t('amenity_booking_price', 'Booking price')}
              value={money(schedule.priceAmount, currency)}
            />
            {deposit > 0 ? (
              <DetailRow
                label={t('amenity_booking_deposit', 'Refundable deposit')}
                value={money(deposit, currency)}
              />
            ) : null}
            <DetailRow
              label={t('amenity_booking_due_now', 'Due now')}
              value={
                <StatusBadge
                  label={
                    isStaffBooking
                      ? t('amenity_booking_no_charge', 'No charge')
                      : mustPayNow
                        ? money(dueNow, currency)
                        : t('amenity_booking_nothing_now', 'Nothing now')
                  }
                  variant={mustPayNow ? 'info' : 'success'}
                />
              }
            />
            {balanceLater > 0 ? (
              <DetailRow
                label={t('amenity_booking_balance_later', 'Balance')}
                value={money(balanceLater, currency)}
                isLast
              />
            ) : null}
          </>
        ) : pricingSnapshot ? (
          <>
            <DetailRow
              label={t('amenity_booking_base_rate', 'Base Rate')}
              value={money(pricingSnapshot.baseAmount, currency)}
            />
            {pricingSnapshot.taxAmount > 0 && (
              <DetailRow
                label={t('taxes', 'Taxes')}
                value={money(pricingSnapshot.taxAmount, currency)}
              />
            )}
            <DetailRow
              label={t('total', 'Total Amount')}
              value={
                <Text className="font-bold text-sm text-primary-ink">
                  {pricingSnapshot.totalAmount === 0
                    ? t('free_access', 'Free Access')
                    : money(pricingSnapshot.totalAmount, currency)}
                </Text>
              }
              isLast
            />
          </>
        ) : null}
      </DetailSection>

      {balanceLater > 0 ? (
        <Text variant="muted" className="text-xs">
          {schedule?.mode === 'PAY_AT_GATE'
            ? t('amenity_booking_balance_gate_note', 'Pay {amount} at the gate before entry.', {
                amount: money(balanceLater, currency),
              })
            : t('amenity_booking_balance_note', 'Pay the balance of {amount} online before your booking, or at the gate before entry.', {
                amount: money(balanceLater, currency),
              })}
        </Text>
      ) : null}

      {schedule?.payAfterApproval && !isStaffBooking ? (
        <Text testID="pay-after-approval-note" variant="muted" className="text-xs">
          {t('amenity_booking_pay_after_approval', 'You pay nothing now. Once an admin approves, you will be asked to pay {amount}.', {
            amount: money(Number(schedule.priceAmount || 0) + Number(schedule.depositAmount || 0), currency),
          })}
        </Text>
      ) : null}

      {/* 4. Payment Method Selector */}
      {mustPayNow && !isHoldExpired ? (
        <View className="bg-card p-4 rounded-3xl gap-3 shadow-sm">
          <Text className="text-base font-bold text-foreground">{t('amenity_booking_pay_with', 'Pay with')}</Text>
          <RadioGroup
            options={methodOptions}
            value={paymentMethod}
            onValueChange={(v) => onPaymentMethodChange(v as BookingPaymentMethod)}
          />
          {walletShort ? (
            <View className="pt-2 border-t border-border gap-2">
              <Text className="text-xs font-medium text-danger">
                {t(
                  'amenity_booking_wallet_short',
                  'Wallet balance is insufficient. Switch to Online Payment (GPay, PhonePe, UPI) or Top Up.',
                  { amount: money(dueNow - balance, currency) }
                )}
              </Text>
              <View className="flex-row items-center gap-2">
                {isOnlineAvailable ? (
                  <Button
                    variant="default"
                    size="sm"
                    onPress={() => onPaymentMethodChange('RAZORPAY')}
                    accessibilityLabel={t('amenity_booking_switch_online', 'Pay Online (UPI / Cards)')}
                    className="flex-1"
                  >
                    <Text className="text-xs font-semibold text-primary-foreground">
                      {t('amenity_booking_pay_online_btn', 'Pay Online')}
                    </Text>
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onPress={onOpenTopUp}
                  accessibilityLabel={t('amenity_booking_top_up', 'Top up wallet')}
                  className={isOnlineAvailable ? 'flex-1' : 'self-start'}
                >
                  <Text className="text-xs font-semibold text-foreground">
                    {t('amenity_booking_top_up', 'Top up wallet')}
                  </Text>
                </Button>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {error ? <ErrorBanner message={error} /> : null}

      {/* 5. Primary Confirm & Action Row */}
      <View className="flex-row items-center gap-3">
        {onRestartBooking ? (
          <Button
            variant="outline"
            onPress={onRestartBooking}
            disabled={confirming}
            className="px-4 flex-row items-center gap-2"
            accessibilityLabel="Change details"
          >
            <Icon as={RotateCcw} size={16} className="text-foreground" />
            <Text className="font-semibold text-foreground text-xs">
              {t('change', 'Change')}
            </Text>
          </Button>
        ) : null}

        <Button
          onPress={onConfirm}
          disabled={isHoldExpired || confirming || walletShort}
          loading={confirming}
          className="flex-1"
          accessibilityLabel={t('amenity_booking_confirm_button', 'Confirm booking')}
        >
          <Text className="font-bold text-sm text-primary-foreground">{ctaLabel}</Text>
        </Button>
      </View>
    </View>
  );
};

export default AmenityBookingCheckoutStep;
