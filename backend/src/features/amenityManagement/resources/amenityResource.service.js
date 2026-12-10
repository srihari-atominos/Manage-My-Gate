import HttpError from '../../../utils/httpError.utils.js';
import amenityResourceRepository from './amenityResource.repository.js';
import amenityFacilityRepository from '../facilities/amenityFacility.repository.js';
import amenityReservationRepository from '../reservations/amenityReservation.repository.js';

/** Most units that are out at the same moment across the given reservations. */
const peakConcurrentUnits = (reservations) => {
  const edges = [];
  for (const r of reservations) {
    const units = Math.max(1, Number(r.quantity) || 1);
    edges.push([new Date(r.effectiveStartDateTime).getTime(), units]);
    edges.push([new Date(r.effectiveEndDateTime).getTime(), -units]);
  }
  // At the same instant a return frees stock before the next pickup takes it.
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let current = 0;
  let peak = 0;
  for (const [, delta] of edges) {
    current += delta;
    if (current > peak) peak = current;
  }
  return peak;
};

export class AmenityResourceService {
  /**
   * Creates a bookable sub-resource under an amenity facility.
   *
   * @param {Object} resourceData
   * @param {import('mongoose').ClientSession} [session]
   */
  async createResource(resourceData, session) {
    if (!resourceData.orgId || !resourceData.facilityId || !resourceData.name) {
      throw new HttpError(400, 'orgId, facilityId, and name are required to create a resource');
    }

    const facility = await amenityFacilityRepository.findById(
      resourceData.facilityId,
      resourceData.orgId,
      session
    );
    if (!facility) {
      throw new HttpError(404, `Parent facility ${resourceData.facilityId} not found`);
    }

    if (resourceData.isSerializedAsset && !String(resourceData.serialNumber || '').trim()) {
      throw new HttpError(400, 'A serial number is required for a serialized asset');
    }

    return amenityResourceRepository.create(resourceData, session);
  }

  /**
   * An inventory facility always has one default item so it can be booked straight away. It is created
   * once: if the facility ever had a resource (even a deleted one) nothing is brought back, and when two
   * requests race the loser reads the winner's item instead of failing on the unique name.
   * @private
   */
  async _provisionDefaultItem(facilityId, orgId, session) {
    if (await amenityResourceRepository.existsAnyForFacility(facilityId, orgId, session)) return null;
    const { amenityFacilityService } = await import('../facilities/amenityFacility.service.js');
    const facility = await amenityFacilityService.getFacilityById(facilityId, orgId, session).catch(() => null);
    if (!facility || facility.archetype !== 'INVENTORY_TOOLS') return null;
    try {
      return await amenityResourceRepository.create(
        {
          orgId: facility.orgId,
          facilityId: facility._id,
          name: facility.name,
          identifier: `${facility.code}-ITEM-01`,
          totalBulkStock: facility.availableStock || facility.capacity || 1,
          isSerializedAsset: false,
          assetState: 'AVAILABLE',
          isActive: !facility.isDraft,
        },
        session
      );
    } catch (err) {
      if (err?.code === 11000) return null;
      throw err;
    }
  }

  /**
   * Refuses a change that would strand upcoming bookings of this resource.
   * @private
   */
  async _assertNoUpcomingBookings(resource, action, session) {
    const upcoming = await amenityReservationRepository.findFutureActiveReservations(
      { orgId: resource.orgId, facilityId: resource.facilityId, resourceId: resource._id },
      session
    );
    if (upcoming.length > 0) {
      throw new HttpError(
        409,
        `Cannot ${action} '${resource.name}': it has ${upcoming.length} upcoming booking(s). Move or cancel them first.`
      );
    }
  }

  /**
   * Retrieves a resource by ID.
   * @param {string|import('mongoose').Types.ObjectId} resourceId
   * @param {string|import('mongoose').Types.ObjectId} [orgId]
   * @param {import('mongoose').ClientSession} [session]
   */
  async getResourceById(resourceId, orgId, session) {
    const resource = await amenityResourceRepository.findById(resourceId, orgId, session);
    if (!resource) {
      throw new HttpError(404, 'Resource not found');
    }
    return resource;
  }

  /**
   * Retrieves all active sub-resources under a facility.
   * Auto-provisions default bulk resource for INVENTORY_TOOLS facilities if none exist.
   * @param {string|import('mongoose').Types.ObjectId} facilityId
   * @param {string|import('mongoose').Types.ObjectId} orgId
   * @param {import('mongoose').ClientSession} [session]
   */
  async getResourcesByFacilityId(facilityId, orgId, session) {
    const resources = await amenityResourceRepository.findActiveByFacilityId(facilityId, orgId, session);
    if ((!resources || resources.length === 0) && facilityId) {
      const provisioned = await this._provisionDefaultItem(facilityId, orgId, session);
      if (provisioned) return [provisioned];
      // Lost a creation race: the winner's item is there now.
      return amenityResourceRepository.findActiveByFacilityId(facilityId, orgId, session);
    }
    return resources;
  }

  /**
   * Retrieves all non-deleted sub-resources under a facility.
   * @param {string|import('mongoose').Types.ObjectId} facilityId
   * @param {string|import('mongoose').Types.ObjectId} orgId
   * @param {import('mongoose').ClientSession} [session]
   */
  async getAllResourcesByFacilityId(facilityId, orgId, session) {
    return amenityResourceRepository.findByFacilityId(facilityId, orgId, session);
  }

  /**
   * Updates an existing resource.
   * @param {string|import('mongoose').Types.ObjectId} resourceId
   * @param {string|import('mongoose').Types.ObjectId} orgId
   * @param {Object} updateData
   * @param {import('mongoose').ClientSession} [session]
   */
  async updateResource(resourceId, orgId, updateData, session) {
    const needsGuard =
      updateData?.isActive === false ||
      (updateData?.totalBulkStock !== undefined && !updateData?.isSerializedAsset);
    if (needsGuard) {
      const current = await amenityResourceRepository.findById(resourceId, orgId, session);
      if (!current) throw new HttpError(404, 'Resource not found');
      if (updateData.isActive === false && current.isActive !== false) {
        await this._assertNoUpcomingBookings(current, 'deactivate', session);
      }
      if (
        updateData.totalBulkStock !== undefined &&
        !current.isSerializedAsset &&
        Number(updateData.totalBulkStock) < Number(current.totalBulkStock)
      ) {
        const upcoming = await amenityReservationRepository.findFutureActiveReservations(
          { orgId: current.orgId, facilityId: current.facilityId, resourceId: current._id },
          session
        );
        const peak = peakConcurrentUnits(upcoming);
        if (Number(updateData.totalBulkStock) < peak) {
          throw new HttpError(
            409,
            `Stock cannot go below ${peak}: that many unit(s) are already booked at the same time.`
          );
        }
      }
    }
    const updated = await amenityResourceRepository.update(resourceId, orgId, updateData, session);
    if (!updated) {
      throw new HttpError(404, 'Resource not found');
    }
    return updated;
  }

  /**
   * Soft deletes a resource.
   * @param {string|import('mongoose').Types.ObjectId} resourceId
   * @param {string|import('mongoose').Types.ObjectId} orgId
   * @param {import('mongoose').ClientSession} [session]
   */
  async softDeleteResource(resourceId, orgId, session) {
    const current = await amenityResourceRepository.findById(resourceId, orgId, session);
    if (!current) throw new HttpError(404, 'Resource not found');
    await this._assertNoUpcomingBookings(current, 'delete', session);
    const deleted = await amenityResourceRepository.softDelete(resourceId, orgId, session);
    if (!deleted) {
      throw new HttpError(404, 'Resource not found');
    }
    return deleted;
  }

  /**
   * Lists resources with pagination via $facet aggregation pipeline.
   * Auto-provisions default bulk resource for INVENTORY_TOOLS facilities if empty.
   * @param {Object} queryParams
   */
  async listResources(queryParams) {
    const result = await amenityResourceRepository.findWithPagination(queryParams);
    // Only an unfiltered first page of an empty facility may trigger the default item: an out-of-range
    // page or an "inactive only" filter being empty says nothing about the facility having no items.
    const unfiltered =
      (queryParams.page || 1) === 1 &&
      queryParams.isActive !== false &&
      !queryParams.resourceType &&
      queryParams.isSerializedAsset === undefined;
    if ((!result.items || result.items.length === 0) && queryParams.facilityId && unfiltered) {
      const autoResource = await this._provisionDefaultItem(queryParams.facilityId, queryParams.orgId);
      if (autoResource) {
        return {
          data: [autoResource],
          items: [autoResource],
          total: 1,
          page: 1,
          limit: queryParams.limit || 10,
          totalPages: 1,
        };
      }
    }
    return result;
  }
}

export const amenityResourceService = new AmenityResourceService();
export default amenityResourceService;
