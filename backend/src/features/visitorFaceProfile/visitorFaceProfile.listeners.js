import visitorPassEvents from '../visitorPass/visitorPass.events.js';
import visitorFaceProfileRepository from './visitorFaceProfile.repository.js';
import logger from '../../utils/logger.utils.js';

/**
 * Automatically purges temporary visitor face profiles when a VisitorPass is revoked or expired.
 */
const purgeFinishedPassFace = async (pass) => {
  const passId = pass?._id;
  const orgId = pass?.orgId;
  if (!passId || !orgId) return;
  if (pass.status !== 'REVOKED' && pass.status !== 'EXPIRED') return;
  try {
    await visitorFaceProfileRepository.deleteByPassId(String(orgId), String(passId));
  } catch (err) {
    logger.error(`[VisitorFaceProfileListener] Failed cleanup for pass ${passId}: ${err.message}`);
  }
};

visitorPassEvents.on('pass_revoked', purgeFinishedPassFace);
visitorPassEvents.on('pass_updated', purgeFinishedPassFace);
