/**
 * Validation rules for /api/users.
 */
'use strict';

const { body } = require('express-validator');
const { LANGUAGES, GENDERS, PRIORITY_CATEGORIES } = require('../utils/constants');

const updateMeRules = [
  body('displayName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be 2-60 characters'),
  body('gender').optional({ values: 'falsy' }).isIn(GENDERS).withMessage('Invalid gender'),
  body('language').optional().isIn(LANGUAGES).withMessage('Unsupported language'),
  body('priorityCategory')
    .optional()
    .isIn(PRIORITY_CATEGORIES)
    .withMessage('Invalid priority category'),
  body('womenSafetyMode').optional().isBoolean().withMessage('womenSafetyMode must be true/false').toBoolean(),
  body('avatarUrl').optional({ values: 'falsy' }).isURL().withMessage('avatarUrl must be a URL'),
  body('phoneLast4')
    .optional({ values: 'falsy' })
    .matches(/^\d{4}$/)
    .withMessage('Enter the last 4 digits of your phone number'),
];

module.exports = { updateMeRules };
