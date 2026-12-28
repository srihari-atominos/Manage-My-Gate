/**
 * Amenity Management Phase 6B.2 - Master Booking Wizard Component
 * Orchestrates controlled multi-step booking, availability validation, server pricing,
 * hold lifecycle, digital wallet/Razorpay payment, and confirmation.
 */

import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView } from '@/lib/theme';
import React, { useEffect, useRef } from 'react';
import { View, ScrollView, Platform } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { formatBookingWindow } from '../../utils/amenityStateHelpers';
import { AmenityFacility } from '../../types/amenityDomain.types';
import { useBackInterceptor } from '@/components/navigation/useBackInterceptor';
import { useAmenityBookingWizard, BookingOnBehalfOf } from '../../hooks/useAmenityBookingWizard';
import { AmenityBookingFlowHeader } from './AmenityBookingFlowHeader';
import { AmenityBookingStepIndicator } from './AmenityBookingStepIndicator';
import { AmenityBookingFlowFooter } from './AmenityBookingFlowFooter';

// Steps
import { AmenityBookingDetailsStep } from './steps/AmenityBookingDetailsStep';
import { AmenityBookingCheckoutStep } from './steps/AmenityBookingCheckoutStep';
import { FacilityResourceStep } from './steps/FacilityResourceStep';
import { DateTimeStep } from './steps/DateTimeStep';
import { GuestQuantityStep } from './steps/GuestQuantityStep';
import { BookingReviewStep } from './steps/BookingReviewStep';
import { BookingHoldPaymentStep } from './steps/BookingHoldPaymentStep';
import { BookingResultView } from './steps/BookingResultView';
import { WaitlistSection } from './WaitlistSection';

// Modals
import { WalletTopUpModal } from '../WalletTopUpModal';
import { RazorpayCheckoutModal } from '../../../billing/components/RazorpayCheckoutModal';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface AmenityBookingWizardProps {
  facility: AmenityFacility;
  /** Day to start on (YYYY-MM-DD); defaults to today. */
  initialDate?: string;
  initialSlot?: string;
  initialStep?: string;
  initialHeadcount?: number;
  initialNotes?: string;
  payOnline?: boolean;
  /** Staff booking for a resident (no charge). */
  onBehalfOf?: BookingOnBehalfOf | null;
  onClose?: () => void;
}

export function AmenityBookingWizard({ facility, initialDate, initialSlot, initialStep, initialHeadcount, initialNotes, payOnline, onBehalfOf = null, onClose }: AmenityBookingWizardProps) {
  const router = useRouter();
  const wizard = useAmenityBookingWizard(facility, { initialDate, initialSlot, initialStep, initialHeadcount, initialNotes, payOnline, onBehalfOf });
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const detailsError = wizard.currentStep.key === 'details' ? wizard.stepError : null;
  // The reason shows above the form while the button that failed is at its bottom.
  useEffect(() => {
    if (detailsError) scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [detailsError]);

  const windowLabel = formatBookingWindow(wizard.startUtcIso, wizard.endUtcIso, facility.timezone || 'Asia/Kolkata');
  // Largest party the facility type allows for this booking.
  const maxParty =
    facility.archetype === 'INVENTORY_TOOLS'
      ? wizard.selectedResource?.isSerializedAsset
        ? 1
        : wizard.selectedResource?.totalBulkStock || facility.maxCapacity
      : facility.archetype === 'ROOM_RESOURCE'
        ? wizard.selectedResource?.totalBulkStock || facility.maxCapacity
        : facility.archetype === 'EVENT_SPACE'
          ? facility.maxCapacity
          : facility.maxHeadcountPerReservation || facility.maxCapacity;

  const isPaymentStep = wizard.currentStep.key === 'payment' || wizard.currentStep.key === 'checkout';
  const isResultStep = wizard.currentStep.key === 'result';
  const isReviewStep = wizard.currentStep.key === 'review';

  const handleCloseToMyBookings = () => {
    wizard.handleRestartBooking();
    router.replace('/(resident)/amenities/my-bookings' as any);
  };

  const handleCancelPress = () => {
    // After booking completion (result step or confirmed reservation), close button navigates directly to My Bookings page
    if (isResultStep || wizard.v2CurrentReservation) {
      handleCloseToMyBookings();
      return;
    }

    if (wizard.activeHold && !wizard.isHoldExpired) {
      wizard.setIsCancelModalOpen(true);
    } else {
      if (onClose) onClose();
      else if (router.canGoBack()) router.back();
      else router.replace('/(resident)/amenities/my-bookings' as any);
    }
  };

  // Android back: previous step. From the first step, or while a slot is held, it follows the close button.
  useBackInterceptor(() => {
    if (isResultStep || wizard.isFirstStep) handleCancelPress();
    else wizard.handleBack();
    return true;
  });

  const handleDonePress = () => {
    handleCloseToMyBookings();
  };

  const handleViewBookingsPress = () => {
    handleCloseToMyBookings();
  };

  return (
    <View className="flex-1 bg-background">
      {/* Header */}
      <AmenityBookingFlowHeader
        archetype={facility.archetype}
        facilityName={facility.name}
        stepTitle={wizard.currentStep.title}
        stepSubtitle={wizard.currentStep.subtitle}
        onBack={wizard.isFirstStep ? undefined : wizard.handleBack}
        onCancel={handleCancelPress}
        canGoBack={!wizard.isFirstStep && !isResultStep}
      />

      {/* Segmented Step Indicator (Hidden on Result View) */}
      {!isResultStep && (
        <AmenityBookingStepIndicator
          steps={wizard.steps.filter((s) => s.key !== 'result')}
          currentStepIndex={wizard.currentStepIndex}
        />
      )}

      {/* Main Scrollable Step Canvas */}
      <ScrollView {...screenScrollProps}
        ref={scrollRef}
        className="flex-1 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer size="form" noGutter>
        <EnterView key={wizard.currentStep.key} className="gap-5 pb-6">
        {wizard.currentStep.key === 'details' && (
          <AmenityBookingDetailsStep
            facility={facility}
            availableResources={wizard.availableResources}
            selectedResource={wizard.selectedResource}
            onSelectResource={wizard.setSelectedResource}
            resourcesLoading={wizard.resourcesLoading}
            selectedDate={wizard.selectedDate}
            onDateChange={wizard.setSelectedDate}
            slots={wizard.availableDailySlots}
            slotsLoading={wizard.loadingDailySlots}
            selectedSlot={wizard.selectedSlot}
            onSelectSlot={wizard.selectWindow}
            nights={wizard.nights}
            onNightsChange={wizard.setNights}
            loanDays={wizard.loanDays}
            onLoanDaysChange={wizard.setLoanDays}
            maxLoanDays={wizard.maxLoanDays}
            endUtcIso={wizard.endUtcIso}
            availabilityResult={wizard.availabilityResult}
            headcount={wizard.headcount}
            quantity={wizard.quantity}
            guests={wizard.guests}
            notes={wizard.bookingNotes}
            onHeadcountChange={wizard.setHeadcount}
            onQuantityChange={wizard.setQuantity}
            onGuestsChange={wizard.setGuests}
            onNotesChange={wizard.setBookingNotes}
            maxParty={maxParty}
            error={wizard.stepError}
          />
        )}

        {(wizard.currentStep.key === 'details' || wizard.currentStep.key === 'datetime') &&
          wizard.fullDailySlots.length > 0 && (
            <WaitlistSection
              fullSlots={wizard.fullDailySlots}
              joined={wizard.waitlistByStart}
              busyStartUtc={wizard.waitlistBusy}
              message={wizard.waitlistMessage}
              onJoin={wizard.joinWaitlistFor}
              onLeave={wizard.leaveWaitlistFor}
            />
          )}

        {wizard.currentStep.key === 'checkout' && (
          <AmenityBookingCheckoutStep
            facility={facility}
            selectedResource={wizard.selectedResource}
            windowLabel={windowLabel}
            headcount={wizard.headcount}
            quantity={wizard.quantity}
            notes={wizard.bookingNotes}
            activeHold={wizard.activeHold}
            holdRemainingSeconds={wizard.holdRemainingSeconds}
            isHoldExpired={wizard.isHoldExpired}
            schedule={wizard.amountSchedule}
            pricingSnapshot={wizard.pricingSnapshot ?? wizard.activeHold?.pricingSnapshot ?? null}
            currency={wizard.currency}
            paymentMethod={wizard.paymentMethod}
            onPaymentMethodChange={wizard.setPaymentMethod}
            balance={wizard.balance}
            isRazorpayConfigured={wizard.isRazorpayConfigured}
            onOpenTopUp={() => wizard.setIsTopUpOpen(true)}
            onConfirm={wizard.handleConfirmReservation}
            onRestartBooking={wizard.handleRestartBooking}
            confirming={wizard.v2Confirming}
            error={wizard.stepError}
            staffBookingFor={onBehalfOf?.residentName || null}
          />
        )}

        {/* Legacy granular step fallbacks for backward compatibility */}
        {wizard.currentStep.key === 'resource' && (
          <FacilityResourceStep
            facility={facility}
            availableResources={wizard.availableResources}
            selectedResource={wizard.selectedResource}
            onSelectResource={wizard.setSelectedResource}
            loading={wizard.resourcesLoading}
          />
        )}

        {wizard.currentStep.key === 'datetime' && (
          <DateTimeStep
            facility={facility}
            selectedDate={wizard.selectedDate}
            onDateChange={wizard.setSelectedDate}
            slots={wizard.availableDailySlots}
            slotsLoading={wizard.loadingDailySlots}
            selectedSlot={wizard.selectedSlot}
            onSelectSlot={wizard.selectWindow}
            nights={wizard.nights}
            onNightsChange={wizard.setNights}
            loanDays={wizard.loanDays}
            onLoanDaysChange={wizard.setLoanDays}
            maxLoanDays={wizard.maxLoanDays}
            endUtcIso={wizard.endUtcIso}
            availabilityResult={wizard.availabilityResult}
            error={wizard.stepError}
          />
        )}

        {wizard.currentStep.key === 'quantity' && (
          <GuestQuantityStep
            facility={facility}
            headcount={wizard.headcount}
            quantity={wizard.quantity}
            guests={wizard.guests}
            notes={wizard.bookingNotes}
            onHeadcountChange={wizard.setHeadcount}
            onQuantityChange={wizard.setQuantity}
            onGuestsChange={wizard.setGuests}
            onNotesChange={wizard.setBookingNotes}
            maxParty={maxParty}
            error={wizard.stepError}
          />
        )}

        {wizard.currentStep.key === 'review' && (
          <BookingReviewStep
            facility={facility}
            selectedResource={wizard.selectedResource}
            windowLabel={windowLabel}
            headcount={wizard.headcount}
            quantity={wizard.quantity}
            pricingSnapshot={wizard.pricingSnapshot ?? wizard.activeHold?.pricingSnapshot ?? null}
            calculatingPricing={wizard.calculatingPricing}
            notes={wizard.bookingNotes}
            error={wizard.stepError}
          />
        )}

        {wizard.currentStep.key === 'payment' && (
          <BookingHoldPaymentStep
            staffBookingFor={onBehalfOf?.residentName || null}
            activeHold={wizard.activeHold}
            holdRemainingSeconds={wizard.holdRemainingSeconds}
            isHoldExpired={wizard.isHoldExpired}
            schedule={wizard.amountSchedule}
            currency={wizard.currency}
            paymentMethod={wizard.paymentMethod}
            onPaymentMethodChange={wizard.setPaymentMethod}
            balance={wizard.balance}
            isRazorpayConfigured={wizard.isRazorpayConfigured}
            onOpenTopUp={() => wizard.setIsTopUpOpen(true)}
            onConfirm={wizard.handleConfirmReservation}
            onRestartBooking={wizard.handleRestartBooking}
            confirming={wizard.v2Confirming}
            error={wizard.stepError}
          />
        )}

        {wizard.currentStep.key === 'result' && (
          <BookingResultView
            facility={facility}
            reservation={wizard.v2CurrentReservation}
            accessPasses={wizard.v2AccessPasses}
            isPassEligible={wizard.isPassEligible}
            onDone={handleDonePress}
            onViewBookings={handleViewBookingsPress}
          />
        )}
        </EnterView>
        </ResponsiveContainer>
      </ScrollView>

      {/* Bottom Sticky Action Footer (Hidden on Payment and Result views) */}
      {!isPaymentStep && !isResultStep && (
        <AmenityBookingFlowFooter
          onBack={wizard.isFirstStep ? undefined : wizard.handleBack}
          onNext={wizard.handleNext}
          canGoBack={!wizard.isFirstStep}
          isLastStep={wizard.isLastStep}
          nextLabel={wizard.currentStep.key === 'details' ? 'Review & Continue' : undefined}
          isHoldStep={isReviewStep}
          priceTotal={wizard.pricingSnapshot?.totalAmount ?? wizard.activeHold?.pricingSnapshot?.totalAmount}
          currency={wizard.pricingSnapshot?.currency ?? wizard.activeHold?.pricingSnapshot?.currency ?? 'INR'}
          loading={wizard.checkingAvailability || wizard.calculatingPricing || wizard.v2Holding}
          disabled={
            wizard.currentStep.key === 'details'
              ? !wizard.selectedSlot ||
                ((facility.archetype === 'ROOM_RESOURCE' || facility.archetype === 'INVENTORY_TOOLS') &&
                  !wizard.selectedResource)
              : (wizard.currentStep.key === 'datetime' && !wizard.selectedSlot) ||
                (wizard.currentStep.key === 'resource' && !wizard.selectedResource)
          }
          disabledHint={
            wizard.currentStep.key === 'details' && !wizard.selectedSlot
              ? 'Select an available time slot above to continue'
              : undefined
          }
        />
      )}

      {/* Hold Abandonment Confirmation Modal */}
      <ConfirmationModal
        visible={wizard.isCancelModalOpen}
        title="Abandon Reservation Hold?"
        message="You have an active temporary hold on this facility. If you leave now, your hold will be released and returned to inventory."
        confirmLabel="Leave & Release Hold"
        cancelLabel="Stay in Booking"
        variant="warning"
        onConfirm={wizard.handleReleaseHoldAndExit}
        onCancel={() => wizard.setIsCancelModalOpen(false)}
      />

      {/* Digital Wallet Top-Up Modal */}
      <WalletTopUpModal
        visible={wizard.isTopUpOpen}
        onClose={() => wizard.setIsTopUpOpen(false)}
        onSubmit={wizard.handleTopUpSubmit}
        loading={wizard.walletLoading}
      />

      {/* Razorpay Checkout Modal */}
      {wizard.razorpayOptions && (
        <RazorpayCheckoutModal
          visible={wizard.isRazorpayOpen}
          options={wizard.razorpayOptions}
          onSuccess={wizard.handleRazorpaySuccess}
          onDismiss={wizard.handleRazorpayDismiss}
          onError={(err) => {
            wizard.handleRazorpayDismiss();
            wizard.setStepError(err?.description || 'Payment was cancelled or failed.');
          }}
        />
      )}
    </View>
  );
}

export default AmenityBookingWizard;
