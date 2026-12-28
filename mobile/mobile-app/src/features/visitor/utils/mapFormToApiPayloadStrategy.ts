import { mapGuestFormToApiPayload } from './mapGuestFormToApiPayload';
import { mapCabFormToApiPayload } from './mapCabFormToApiPayload';
import { mapDeliveryFormToApiPayload } from './mapDeliveryFormToApiPayload';
import { mapServiceFormToApiPayload } from './mapServiceFormToApiPayload';
import { mapGroupFormToApiPayload } from './mapGroupFormToApiPayload';
import { PassTypeKey } from '../mocks/visitorMocks';
import type { SelectedWalkInDestination } from '../components/guard/WalkInDestinationChips';

export interface PassPayloadContext {
  role: 'RESIDENT' | 'ADMIN' | 'GUARD';
  orgId: string;
  createdById?: string;
  villaId?: string;
  destinations?: SelectedWalkInDestination[];
  isPrivate?: boolean;
  adminNotes?: string;
}

const mapDestinationsToPayload = (destinations?: SelectedWalkInDestination[]) => {
  if (!Array.isArray(destinations) || destinations.length === 0) return [];
  return destinations
    .filter((d) => d && (d.villaId || d.residentId))
    .map((d) => ({
      ...(d.villaId ? { villaId: d.villaId } : {}),
      ...(d.villaName ? { villaLabel: d.villaName } : {}),
      ...(d.residentId ? { residentId: d.residentId } : {}),
      ...(d.residentName ? { residentName: d.residentName } : {}),
    }));
};

/**
 * Enterprise Pass Payload Strategy Mapper
 * Seamlessly maps wizard form inputs across all pass types (GUEST, CAB, DELIVERY, SERVICE, GROUP)
 * while injecting role context (Resident vs Admin vs Guard) and optional Villa assignment.
 */
export const mapFormToApiPayloadStrategy = (
  passType: PassTypeKey,
  formData: any,
  context: PassPayloadContext
) => {
  const mappedContextDestinations = mapDestinationsToPayload(context.destinations);
  const resolvedVillaId = context.villaId || mappedContextDestinations[0]?.villaId || undefined;
  const baseContext = {
    orgId: context.orgId,
    createdById: context.createdById,
    villaId: resolvedVillaId,
    ...(mappedContextDestinations.length > 0 ? { targetDestinations: mappedContextDestinations } : {}),
    isPrivate: context.isPrivate ?? false,
    role: context.role,
  };

  switch (passType) {
    case 'GUEST': {
      const payload = mapGuestFormToApiPayload(
        formData.guestDetails,
        formData.guestSchedule,
        formData.guestOptions
      );
      return {
        ...payload,
        ...baseContext,
        passType: context.role === 'ADMIN' && !context.villaId ? 'ADMIN_GUEST' : 'GUEST',
        ...(context.adminNotes ? { adminNotes: context.adminNotes } : {}),
      };
    }

    case 'CAB': {
      const payload = mapCabFormToApiPayload(
        formData.cabProvider,
        formData.cabVehicle,
        formData.cabSchedule,
        baseContext,
        formData.customCabProvider
      );
      return {
        ...payload,
        ...baseContext,
        passType: 'CAB',
      };
    }

    case 'DELIVERY': {
      const payload = mapDeliveryFormToApiPayload(
        formData.deliveryPartner,
        formData.deliveryDetails,
        formData.deliveryValidity,
        baseContext,
        formData.customDeliveryPartner
      );
      return {
        ...payload,
        ...baseContext,
        passType: 'DELIVERY',
      };
    }

    case 'SERVICE': {
      const payload = mapServiceFormToApiPayload(
        formData.staffDetails,
        formData.serviceCategory,
        formData.serviceDateRange,
        formData.serviceWeekdays,
        formData.serviceTimeWindow,
        {
          orgId: context.orgId,
          createdById: context.createdById,
          villaId: resolvedVillaId,
        }
      );
      const mergedDestinations =
        Array.isArray(payload.targetDestinations) && payload.targetDestinations.length > 0
          ? payload.targetDestinations
          : mappedContextDestinations;
      return {
        ...payload,
        ...baseContext,
        villaId: resolvedVillaId || payload.villaId,
        ...(mergedDestinations.length > 0 ? { targetDestinations: mergedDestinations } : {}),
        passType: 'SERVICE',
      };
    }

    case 'GROUP': {
      const payload = mapGroupFormToApiPayload(
        formData.groupDetails,
        formData.groupGuests
      );
      return {
        ...payload,
        ...baseContext,
        passType: 'GUEST',
        isGroupPass: true,
      };
    }

    default:
      throw new Error(`Unsupported pass type key: ${passType}`);
  }
};

export default mapFormToApiPayloadStrategy;
