import { body, param, query } from 'express-validator';

export const createPollRules = () => {
  return [
    body('question')
      .trim()
      .notEmpty().withMessage('Poll question is required')
      .isLength({ min: 3, max: 200 }).withMessage('Question must be between 3 and 200 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
    body('options')
      .custom((options, { req }) => {
        if (req.body?.status === 'Draft') {
          if (!options || !Array.isArray(options)) return true;
          if (options.length > 10) {
            throw new Error('Poll cannot exceed 10 options');
          }
          return true;
        }
        if (!Array.isArray(options) || options.length < 2 || options.length > 10) {
          throw new Error('Poll must have between 2 and 10 options');
        }
        return true;
      }),
    body('options.*.text')
      .custom((text, { req }) => {
        if (req.body?.status === 'Draft') return true;
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
          throw new Error('Option text cannot be empty');
        }
        return true;
      }),
    body('options')
      .custom((options, { req }) => {
        if (req.body?.status === 'Draft') return true;
        if (!Array.isArray(options)) return true;
        const texts = options.map((opt) => (opt && opt.text ? opt.text.trim().toLowerCase() : ''));
        const validTexts = texts.filter((t) => t.length > 0);
        const uniqueTexts = new Set(validTexts);
        if (uniqueTexts.size !== validTexts.length) {
          throw new Error('Options must be unique');
        }
        return true;
      }),
    body('endDate')
      .custom((value, { req }) => {
        if (req.body?.status === 'Draft') {
          if (!value) return true;
          if (isNaN(new Date(value).getTime())) {
            throw new Error('Must be a valid date format');
          }
          return true;
        }
        if (!value) {
          throw new Error('End date is required');
        }
        if (isNaN(new Date(value).getTime())) {
          throw new Error('Must be a valid date format');
        }
        if (new Date(value) <= new Date()) {
          throw new Error('End date must be in the future');
        }
        return true;
      }),
    body('scheduleDate')
      .optional({ nullable: true })
      .isISO8601().withMessage('Must be a valid date format')
      .custom((value, { req }) => {
        if (!value) return true;
        const schedule = new Date(value);
        if (schedule <= new Date()) {
          throw new Error('Schedule date must be in the future');
        }
        if (req.body?.endDate && new Date(req.body.endDate) <= schedule) {
          throw new Error('End date must be after schedule date');
        }
        return true;
      }),
    body('status')
      .optional()
      .isIn(['Draft', 'Scheduled', 'Active', 'Closed']).withMessage('Invalid poll status')
      .custom((status, { req }) => {
        if (status === 'Scheduled' && !req.body?.scheduleDate) {
          throw new Error('scheduleDate is required when poll status is Scheduled');
        }
        return true;
      }),
    body('choiceType')
      .optional()
      .isIn(['SINGLE_CHOICE', 'MULTIPLE_CHOICE']).withMessage('Invalid choice type'),
    body('maxChoices')
      .optional()
      .isInt({ min: 1 }).withMessage('maxChoices must be at least 1'),
    body('votingMode')
      .optional()
      .isIn(['ONE_PER_USER', 'ONE_PER_UNIT']).withMessage('Invalid voting mode'),
    body('resultsVisibility')
      .optional()
      .isIn(['ALWAYS', 'AFTER_VOTE', 'AFTER_EXPIRY', 'ADMIN_ONLY']).withMessage('Invalid results visibility'),
    body('isAnonymous')
      .optional()
      .isBoolean().withMessage('isAnonymous must be a boolean'),
    body('isPinned')
      .optional()
      .isBoolean().withMessage('isPinned must be a boolean'),
    body('quorumPercentage')
      .optional()
      .isInt({ min: 0, max: 100 }).withMessage('quorumPercentage must be between 0 and 100'),
    body('targetAudience')
      .optional()
      .isObject().withMessage('targetAudience must be an object'),
  ];
};

export const updatePollRules = () => {
  return [
    param('id').isMongoId().withMessage('Invalid Poll ID format'),
    body('question')
      .optional()
      .trim()
      .notEmpty().withMessage('Poll question is required')
      .isLength({ min: 5, max: 200 }).withMessage('Question must be between 5 and 200 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
    body('endDate')
      .optional()
      .isISO8601().withMessage('Must be a valid date format')
      .custom((value) => {
        if (new Date(value) <= new Date()) {
          throw new Error('End date must be in the future');
        }
        return true;
      }),
    body('choiceType')
      .optional()
      .isIn(['SINGLE_CHOICE', 'MULTIPLE_CHOICE']).withMessage('Invalid choice type'),
    body('maxChoices')
      .optional()
      .isInt({ min: 1 }).withMessage('maxChoices must be at least 1'),
    body('votingMode')
      .optional()
      .isIn(['ONE_PER_USER', 'ONE_PER_UNIT']).withMessage('Invalid voting mode'),
    body('resultsVisibility')
      .optional()
      .isIn(['ALWAYS', 'AFTER_VOTE', 'AFTER_EXPIRY', 'ADMIN_ONLY']).withMessage('Invalid results visibility'),
    body('isAnonymous')
      .optional()
      .isBoolean().withMessage('isAnonymous must be a boolean'),
    body('isPinned')
      .optional()
      .isBoolean().withMessage('isPinned must be a boolean'),
    body('quorumPercentage')
      .optional()
      .isInt({ min: 0, max: 100 }).withMessage('quorumPercentage must be between 0 and 100'),
    body('targetAudience')
      .optional()
      .isObject().withMessage('targetAudience must be an object'),
    body('scheduleDate')
      .optional({ nullable: true })
      .isISO8601().withMessage('Must be a valid date format')
      .custom((value, { req }) => {
        if (!value) return true;
        const schedule = new Date(value);
        if (schedule <= new Date()) {
          throw new Error('Schedule date must be in the future');
        }
        if (req.body?.endDate && new Date(req.body.endDate) <= schedule) {
          throw new Error('End date must be after schedule date');
        }
        return true;
      }),
    body('status')
      .optional()
      .isIn(['Draft', 'Scheduled', 'Active', 'Closed']).withMessage('Invalid poll status'),
  ];
};

export const voteRules = () => {
  return [
    param('id').isMongoId().withMessage('Invalid Poll ID format'),
    body('optionIndex')
      .optional()
      .isInt({ min: 0 }).withMessage('optionIndex must be a non-negative integer'),
    body('selectedOptionIndex')
      .optional()
      .isInt({ min: 0 }).withMessage('selectedOptionIndex must be a non-negative integer'),
    body('selectedOptions')
      .optional()
      .isArray().withMessage('selectedOptions must be an array of integers'),
    body('selectedOptions.*')
      .optional()
      .isInt({ min: 0 }).withMessage('selectedOptions items must be non-negative integers'),
    body('selectedOptionIndices')
      .optional()
      .isArray().withMessage('selectedOptionIndices must be an array of integers'),
    body('selectedOptionIndices.*')
      .optional()
      .isInt({ min: 0 }).withMessage('selectedOptionIndices items must be non-negative integers'),
    body('optionIndices')
      .optional()
      .isArray().withMessage('optionIndices must be an array of integers'),
    body('optionIndices.*')
      .optional()
      .isInt({ min: 0 }).withMessage('optionIndices items must be non-negative integers'),
    body('unitId')
      .optional()
      .isMongoId().withMessage('unitId must be a valid ID'),
    body().custom((value) => {
      const hasOptionIndex = typeof value.optionIndex === 'number' || typeof value.selectedOptionIndex === 'number';
      const hasSelectedOptions =
        (Array.isArray(value.selectedOptions) && value.selectedOptions.length > 0) ||
        (Array.isArray(value.selectedOptionIndices) && value.selectedOptionIndices.length > 0) ||
        (Array.isArray(value.optionIndices) && value.optionIndices.length > 0);

      if (!hasOptionIndex && !hasSelectedOptions) {
        throw new Error('At least one option selection (optionIndex or selectedOptions) is required');
      }
      return true;
    }),
  ];
};

export const validateIdRule = () => {
  return [
    param('id').isMongoId().withMessage('Invalid Poll ID format'),
  ];
};

export const paginationRules = () => {
  return [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100').toInt(),
  ];
};
