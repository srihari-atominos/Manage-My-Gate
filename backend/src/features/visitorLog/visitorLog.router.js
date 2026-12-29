import { Router } from 'express';
import visitorLogController from './visitorLog.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import {
  preApprovedEntryRules,
  walkInRequestRules,
  resolveWalkInRules,
  checkoutRules,
  batchCheckoutRules,
  overstaySettingsRules,
  walkInSettingsRules,
} from './visitorLog.validator.js';
import { visitorPhotoUpload } from './middlewares/visitorPhotoUpload.middleware.js';
import { syncMulterUploadToAzure } from '../../middlewares/azureUploadSync.middleware.js';
import aadhaarPhotoUpload from '../technician/technician.aadhaarUpload.middleware.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';

const router = Router();

router.use(isAuthenticated, tenantContext);

router.post('/photo', visitorPhotoUpload, syncMulterUploadToAzure('visitors'), visitorLogController.uploadVisitorPhoto);
router.post('/walk-in/id-card', aadhaarPhotoUpload, visitorLogController.uploadWalkInIdCard);
router.get('/walk-in/id-card/:id', visitorLogController.serveWalkInIdCard);
router.post('/pre-approved', validate(preApprovedEntryRules), visitorLogController.logPreApproved);
router.post('/walk-in', validate(walkInRequestRules), visitorLogController.initiateWalkIn);
router.patch('/walk-in/:id/resolve', validate(resolveWalkInRules), visitorLogController.resolveWalkIn);
router.post('/walk-in/:id/ask-again', visitorLogController.askAgain);
router.patch('/batch/:batchId/checkout', validate(batchCheckoutRules), visitorLogController.checkoutBatch);
router.patch('/:id/checkout', validate(checkoutRules), visitorLogController.checkout);
router.get('/settings/overstay', visitorLogController.getOverstaySettings);
router.put('/settings/overstay', validate(overstaySettingsRules), visitorLogController.updateOverstaySettings);
router.get('/settings/walk-in', visitorLogController.getWalkInSettings);
router.put('/settings/walk-in', validate(walkInSettingsRules), visitorLogController.updateWalkInSettings);
router.get('/pass/:passId/timeline', visitorLogController.getPassTimeline);
router.get('/org/:orgId/inside', visitorLogController.getInside);
router.get('/org/:orgId/pending', visitorLogController.getPending);
router.get('/org/:orgId/walk-ins', visitorLogController.getWalkInBoard);
router.get('/org/:orgId', visitorLogController.getHistory);

export default router;
