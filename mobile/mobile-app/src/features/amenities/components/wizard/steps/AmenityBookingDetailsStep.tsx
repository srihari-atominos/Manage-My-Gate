/**
 * Amenity Management - Unified Page 1: Booking Details & Schedule Step
 * Consolidates Resource Selection, Date & Slot/Window Selection, and Headcount/Quantity & Notes
 * into a single cohesive, user-friendly booking experience.
 */

import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { AmenityFacility, AmenityResource, AmenityGuest, AmenityAvailabilityResult } from '../../../types/amenityDomain.types';
import { ApiDailySlot } from '../../../services/amenityManagementService';
import { FacilityResourceStep } from './FacilityResourceStep';
import { DateTimeStep } from './DateTimeStep';
import { GuestQuantityStep } from './GuestQuantityStep';
import { useTranslation } from '@/src/utils/i18n';

export interface AmenityBookingDetailsStepProps {
  facility: AmenityFacility;
  availableResources: AmenityResource[];
  selectedResource: AmenityResource | null;
  onSelectResource: (resource: AmenityResource) => void;
  resourcesLoading?: boolean;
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
  headcount: number;
  quantity: number;
  guests: AmenityGuest[];
  notes: string;
  onHeadcountChange: (count: number) => void;
  onQuantityChange: (qty: number) => void;
  onGuestsChange: (guests: AmenityGuest[]) => void;
  onNotesChange: (notes: string) => void;
  maxParty?: number;
  error?: string | null;
}

export const AmenityBookingDetailsStep: React.FC<AmenityBookingDetailsStepProps> = ({
  facility,
  availableResources,
  selectedResource,
  onSelectResource,
  resourcesLoading = false,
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
  availabilityResult,
  headcount,
  quantity,
  guests,
  notes,
  onHeadcountChange,
  onQuantityChange,
  onGuestsChange,
  onNotesChange,
  maxParty,
  error,
}) => {
  const { t } = useTranslation();
  const isResourceDriven = facility.archetype === 'ROOM_RESOURCE' || facility.archetype === 'INVENTORY_TOOLS';

  return (
    <View className="gap-6">
      {error ? (
        <ErrorBanner message={error} />
      ) : null}

      {/* 1. Resource / Equipment Selection (Conditional) */}
      {isResourceDriven && (
        <FacilityResourceStep
          facility={facility}
          availableResources={availableResources}
          selectedResource={selectedResource}
          onSelectResource={onSelectResource}
          loading={resourcesLoading}
        />
      )}

      {/* 2. Schedule, Date & Slot Selection */}
      <DateTimeStep
        facility={facility}
        selectedDate={selectedDate}
        onDateChange={onDateChange}
        slots={slots}
        slotsLoading={slotsLoading}
        selectedSlot={selectedSlot}
        onSelectSlot={onSelectSlot}
        nights={nights}
        onNightsChange={onNightsChange}
        loanDays={loanDays}
        onLoanDaysChange={onLoanDaysChange}
        maxLoanDays={maxLoanDays}
        endUtcIso={endUtcIso}
        availabilityResult={availabilityResult}
        error={null}
      />

      {/* 3. Party Size, Quantity & Additional Details */}
      <GuestQuantityStep
        facility={facility}
        headcount={headcount}
        quantity={quantity}
        guests={guests}
        notes={notes}
        onHeadcountChange={onHeadcountChange}
        onQuantityChange={onQuantityChange}
        onGuestsChange={onGuestsChange}
        onNotesChange={onNotesChange}
        maxParty={maxParty}
        error={null}
      />
    </View>
  );
};

export default AmenityBookingDetailsStep;
