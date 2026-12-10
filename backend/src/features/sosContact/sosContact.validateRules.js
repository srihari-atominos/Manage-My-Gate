import { body } from 'express-validator';

export const upsertSosContactsRules = [
  body('entries')
    .isArray({ max: 10 })
    .withMessage('entries must be an array of at most 10 neighbor villas.'),
  body('entries.*.targetVillaId')
    .isMongoId()
    .withMessage('Each entry must include a valid targetVillaId.'),
  body('entries.*.selectionMode')
    .isIn(['ALL_MEMBERS', 'SELECTED_MEMBERS'])
    .withMessage('selectionMode must be ALL_MEMBERS or SELECTED_MEMBERS.'),
  body('entries.*.memberIds')
    .optional()
    .isArray()
    .withMessage('memberIds must be an array.'),
  body('entries.*.memberIds.*')
    .optional()
    .isMongoId()
    .withMessage('Each memberId must be a valid Mongo ID.'),
  body('primaryCallPreference')
    .optional()
    .isIn(['SECURITY', 'NEIGHBOR'])
    .withMessage('primaryCallPreference must be SECURITY or NEIGHBOR.'),
  body('primaryNeighborUserId')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('primaryNeighborUserId must be a valid Mongo ID.'),
];
