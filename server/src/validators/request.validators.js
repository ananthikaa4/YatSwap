/**
 * Validation rules for /api/requests (swap requests).
 */
'use strict';

const { body } = require('express-validator');
const { BERTH_TYPES, REQUEST_STATUSES } = require('../utils/constants');

const createRequestRules = [
  body('journey').isMongoId().withMessage('Select one of your journeys'),
  body('wantedBerthTypes')
    .isArray({ min: 1, max: 8 })
    .withMessage('Choose at least one berth type you would accept'),
  body('wantedBerthTypes.*').isIn(BERTH_TYPES).withMessage('Invalid berth type'),
  body('wantedCoaches').optional().isArray({ max: 12 }).withMessage('Too many coaches listed'),
  body('wantedCoaches.*')
    .optional()
    .trim()
    .matches(/^[A-Za-z]{1,2}\d{1,2}$/)
    .withMessage('Coach must look like S4, B1 or A2'),
  body('sameCoachOnly').optional().isBoolean().toBoolean(),
  body('womenOnly').optional().isBoolean().toBoolean(),
  body('allowChain').optional().isBoolean().toBoolean(),
  body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).withMessage('Reason cannot exceed 200 characters'),
  body('group').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid group id'),
];

const updateRequestRules = [
  body('wantedBerthTypes').optional().isArray({ min: 1, max: 8 }).withMessage('Choose at least one berth type'),
  body('wantedBerthTypes.*').optional().isIn(BERTH_TYPES).withMessage('Invalid berth type'),
  body('wantedCoaches').optional().isArray({ max: 12 }),
  body('wantedCoaches.*')
    .optional()
    .trim()
    .matches(/^[A-Za-z]{1,2}\d{1,2}$/)
    .withMessage('Coach must look like S4, B1 or A2'),
  body('sameCoachOnly').optional().isBoolean().toBoolean(),
  body('womenOnly').optional().isBoolean().toBoolean(),
  body('allowChain').optional().isBoolean().toBoolean(),
  body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 200 }),
  body('status').optional().isIn(REQUEST_STATUSES).withMessage('Invalid status'),
];

module.exports = { createRequestRules, updateRequestRules };
