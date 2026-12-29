import { body } from 'express-validator';
import HttpError from '../../utils/httpError.utils.js';
import {
  assertValidAadhaarPhoto,
  mimeForKey,
  openAadhaarPhotoStream,
  removeAadhaarPhoto,
  saveAadhaarPhoto,
} from '../../utils/staffAadhaarPhoto.utils.js';
import { WalkInIdCard } from './walkInIdCard.model.js';

export const WALK_IN_PASS_TYPES = ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'];
export const WALK_IN_DROP_OFFS = ['DOORSTEP', 'LEAVE_AT_GATE'];
export const MAX_WALK_IN_PEOPLE = 500;
/** A year, and room for a leap day and the end of the last day. */
export const MAX_STAFF_PASS_MS = 367 * 24 * 60 * 60 * 1000;
/** Same limit as a staff pass a resident creates: often enough to be daily. */
const STAFF_PASS_USES = 999;
export const GUEST_ENTRY_MODES = ['SINGLE', 'MULTIPLE'];
/** Thirty days, counting today, and room for a time zone. */
export const MAX_GUEST_PASS_MS = 31 * 24 * 60 * 60 * 1000;
/** Same limits as a guest pass a resident creates. */
const GUEST_PASS_USES = { SINGLE: 1, MULTIPLE: 99 };

// The gate sends its own calendar day, which can differ from the server's by a time zone.
const VISIT_DATE_SLACK_MS = 36 * 60 * 60 * 1000;

/** Runs the rest of the chain only for these pass types. */
const onlyFor = (chain, ...types) =>
  chain.if((_, { req }) => {
    if (!types.includes(req.body?.walkIn?.passType)) throw new Error('not for this pass type');
    return true;
  });
const shortText = (path, label, max) =>
  body(path)
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .isLength({ max })
    .withMessage(`${label} must be at most ${max} characters`);

/** Apps from before pass types send no `walkIn`, and stay valid. */
export const walkInDetailRules = [
  body('walkIn')
    .optional()
    .isObject()
    .withMessage('Walk-in details must be an object')
    .bail()
    .custom((value) => WALK_IN_PASS_TYPES.includes(value.passType))
    .withMessage(`Pass type must be one of: ${WALK_IN_PASS_TYPES.join(', ')}`),

  onlyFor(body('walkIn.visitDate'), ...WALK_IN_PASS_TYPES)
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Visit date is required (YYYY-MM-DD)')
    .bail()
    .custom((value) => Math.abs(Date.parse(`${value}T12:00:00Z`) - Date.now()) <= VISIT_DATE_SLACK_MS)
    .withMessage('Visit date must be today'),

  onlyFor(body('walkIn.peopleCount'), 'GROUP')
    .isInt({ min: 2, max: MAX_WALK_IN_PEOPLE })
    .withMessage(`Number of people must be between 2 and ${MAX_WALK_IN_PEOPLE}`),

  onlyFor(body('walkIn.provider'), 'CAB', 'DELIVERY')
    .trim()
    .notEmpty()
    .withMessage('Provider is required'),

  onlyFor(body('walkIn.dropOff'), 'DELIVERY')
    .isIn(WALK_IN_DROP_OFFS)
    .withMessage(`Drop-off must be one of: ${WALK_IN_DROP_OFFS.join(', ')}`),

  onlyFor(body('walkIn.serviceCategory'), 'SERVICE')
    .trim()
    .notEmpty()
    .withMessage('Service category is required'),

  // Missing on requests from older apps, which let the person in once.
  onlyFor(body('walkIn.validUntil'), 'SERVICE')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('Pass end date is not valid')
    .bail()
    .custom((value) => Date.parse(value) > Date.now() && Date.parse(value) <= Date.now() + MAX_STAFF_PASS_MS)
    .withMessage('A staff pass must end between today and one year from now'),

  // Also missing on requests from older apps.
  onlyFor(body('walkIn.entryMode'), 'GUEST')
    .optional({ checkFalsy: true })
    .isIn(GUEST_ENTRY_MODES)
    .withMessage(`Entry must be one of: ${GUEST_ENTRY_MODES.join(', ')}`)
    .bail()
    .custom((_, { req }) => Boolean(req.body.walkIn.validUntil))
    .withMessage('Choose how many days the guest pass works'),

  onlyFor(body('walkIn.validUntil'), 'GUEST')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('Pass end date is not valid')
    .bail()
    .custom((value) => Date.parse(value) > Date.now() && Date.parse(value) <= Date.now() + MAX_GUEST_PASS_MS)
    .withMessage('A guest pass must end between today and 30 days from now'),

  shortText('walkIn.provider', 'Provider', 60),
  shortText('walkIn.orderNumber', 'Order number', 60),
  shortText('walkIn.agencyName', 'Agency name', 100),
  shortText('walkIn.agencyPhone', 'Agency phone', 20),
  shortText('walkIn.serviceCategory', 'Service category', 60),

  body(['walkIn.aadhaarFrontId', 'walkIn.aadhaarBackId'])
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('Aadhaar card image is not valid'),
];

/** The person who brings a parcel need not give a number; everyone else must. */
export const phoneIsOptional = (req) => req.body?.walkIn?.passType === 'DELIVERY' && !req.body?.snapshot?.phone;

/** Keeps only what the pass type uses, and refuses card images this guard did not upload. */
export async function buildWalkInDetails(walkIn, { orgId, guardId }) {
  if (!walkIn?.passType) return undefined;
  const { passType, visitDate } = walkIn;
  const text = (value) => (value ? String(value).trim() : undefined) || undefined;
  const details = { passType, visitDate };

  if (passType === 'GUEST' && walkIn.entryMode && walkIn.validUntil) {
    details.entryMode = walkIn.entryMode;
    details.validUntil = new Date(walkIn.validUntil);
  }
  if (passType === 'GROUP') details.peopleCount = Number(walkIn.peopleCount);
  if (passType === 'CAB' || passType === 'DELIVERY') details.provider = text(walkIn.provider);
  if (passType === 'DELIVERY') {
    details.dropOff = walkIn.dropOff;
    details.orderNumber = text(walkIn.orderNumber);
  }
  if (passType === 'SERVICE') {
    details.serviceCategory = text(walkIn.serviceCategory);
    details.agencyName = text(walkIn.agencyName);
    details.agencyPhone = text(walkIn.agencyPhone);
    details.validUntil = walkIn.validUntil ? new Date(walkIn.validUntil) : undefined;
    details.aadhaarFrontId = walkIn.aadhaarFrontId || undefined;
    details.aadhaarBackId = walkIn.aadhaarBackId || undefined;
    const ids = [...new Set([details.aadhaarFrontId, details.aadhaarBackId].filter(Boolean).map(String))];
    if (ids.length > 0) {
      const owned = await WalkInIdCard.countDocuments({ _id: { $in: ids }, orgId, uploadedById: guardId });
      if (owned !== ids.length) throw new HttpError(400, 'Take the Aadhaar card photos again.');
    }
  }
  return details;
}

/** Whether approving this request also gives the person a pass for the days that follow. */
export const earnsPass = (log, now = new Date()) => {
  const { passType, entryMode, validUntil } = log?.walkIn ?? {};
  const lasts = passType === 'SERVICE' || (passType === 'GUEST' && Boolean(entryMode));
  return lasts && Boolean(validUntil) && new Date(validUntil) > now;
};

/** The pass belongs to the host who was asked, so they can cancel it like any pass of their own. */
export function passFrom(log, villa, passId, now = new Date()) {
  const { snapshot = {}, walkIn, residentId: hostId } = log;
  const villaId = log.villaId || undefined;
  const block = villa?.blockOrBuilding ? ` (${villa.blockOrBuilding})` : '';
  const forType =
    walkIn.passType === 'GUEST'
      ? {
          passType: 'GUEST',
          purpose: snapshot.purpose,
          ...(snapshot.vehicleNumber ? { vehicleDetails: { number: snapshot.vehicleNumber } } : {}),
          usageLimit: { maxUses: GUEST_PASS_USES[walkIn.entryMode] },
        }
      : {
          passType: 'SERVICE',
          purpose: walkIn.serviceCategory,
          serviceDetails: { category: walkIn.serviceCategory, ...(walkIn.agencyName ? { notes: walkIn.agencyName } : {}) },
          usageLimit: { maxUses: STAFF_PASS_USES },
        };
  return {
    _id: passId,
    orgId: log.orgId,
    createdById: hostId,
    ...(villaId ? { villaId } : {}),
    targetDestinations: [{
      ...(villaId ? { villaId } : {}),
      ...(villa?.unitNumber ? { villaLabel: `Villa ${villa.unitNumber}${block}` } : {}),
      residentId: hostId,
    }],
    visitorDetails: { name: snapshot.visitorName, phone: snapshot.phone, photoUrl: snapshot.photoUrl },
    validity: { startDate: now, endDate: walkIn.validUntil },
    ...forType,
  };
}

export async function saveWalkInIdCard(file, { orgId, guardId }) {
  const ext = assertValidAadhaarPhoto(file);
  const photoKey = await saveAadhaarPhoto(file.buffer, ext);
  try {
    const card = await WalkInIdCard.create({ orgId, uploadedById: guardId, photoKey });
    return { id: String(card._id) };
  } catch (error) {
    await removeAadhaarPhoto(photoKey);
    throw error;
  }
}

export async function openWalkInIdCard(id, orgId) {
  const card = /^[0-9a-f]{24}$/i.test(String(id)) ? await WalkInIdCard.findOne({ _id: id, orgId }) : null;
  const stream = card ? await openAadhaarPhotoStream(card.photoKey) : null;
  if (!stream) throw new HttpError(404, 'Aadhaar card photo not found');
  return { stream, mime: mimeForKey(card.photoKey) };
}

/** Images go first: a record without its image is retried tomorrow, an image without a record is lost for good. */
export async function purgeWalkInIdCards(cutoffDate) {
  const expired = await WalkInIdCard.find({ createdAt: { $lt: cutoffDate } }).select('photoKey').lean();
  let deleted = 0;
  for (const card of expired) {
    await removeAadhaarPhoto(card.photoKey);
    await WalkInIdCard.deleteOne({ _id: card._id });
    deleted += 1;
  }
  return deleted;
}
