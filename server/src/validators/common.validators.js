/**
 * Small reusable express-validator building blocks.
 */
'use strict';

const { param, query } = require('express-validator');

/** :id must be a 24-char hex Mongo ObjectId. */
const objectIdParam = (name = 'id') =>
  param(name).isMongoId().withMessage(`"${name}" must be a valid id`);

/** ?page & ?limit for list endpoints. */
const paginationRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more').toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100')
    .toInt(),
];

/** PNR: exactly 10 digits. */
const pnrParam = param('pnr')
  .trim()
  .matches(/^\d{10}$/)
  .withMessage('PNR must be exactly 10 digits');

module.exports = { objectIdParam, paginationRules, pnrParam };
