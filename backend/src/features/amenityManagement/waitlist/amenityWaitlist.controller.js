import amenityWaitlistService from './amenityWaitlist.service.js';

export class AmenityWaitlistController {
  async join(req, res, next) {
    try {
      const data = await amenityWaitlistService.join({
        orgId: req.tenant.orgId,
        residentId: req.user.id || req.user._id,
        facilityId: req.body.facilityId,
        resourceId: req.body.resourceId || null,
        startDateTime: req.body.startDateTime,
        endDateTime: req.body.endDateTime,
        headcount: Number(req.body.headcount) || 1,
        quantity: Number(req.body.quantity) || 1,
      });
      res.success(data, 'You are on the waiting list. We will notify you if the time opens up.', 201);
    } catch (error) {
      next(error);
    }
  }

  async mine(req, res, next) {
    try {
      const data = await amenityWaitlistService.listMine({
        orgId: req.tenant.orgId,
        residentId: req.user.id || req.user._id,
      });
      res.success(data, 'Waiting list retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async leave(req, res, next) {
    try {
      await amenityWaitlistService.leave({
        orgId: req.tenant.orgId,
        residentId: req.user.id || req.user._id,
        entryId: req.params.waitlistId,
      });
      res.success({ left: true }, 'You have left the waiting list.');
    } catch (error) {
      next(error);
    }
  }
}

export default new AmenityWaitlistController();
