/**
 * Validation rules for /api/matches and /api/ratings.
 */
'use strict';

const { body, param, query } = require('express-validator');
const { MATCH_STATUSES, RATING_TAGS } = require('../utils/constants');
const { paginationRules } = require('./common.validators');

const listMatchRules = [
  query('status').optional().isIn(MATCH_STATUSES).withMessage('Invalid status filter'),
  ...paginationRules,
];

const findRules = [param('requestId').isMongoId().withMessage('"requestId" must be a valid id')];

const completeRules = [
  body('code')
    .trim()
    .matches(/^[A-Za-z0-9]{6}$/)
    .withMessage('Enter the 6-character code shown on your co-passenger’s screen')
    .toUpperCase(),
];

const messageRules = [
  body('text')
    .isString()
    .withMessage('Message must be text')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be 1-500 characters'),
];

const listMessageRules = [
  query('after').optional().isISO8601().withMessage('"after" must be an ISO date'),
];

const createRatingRules = [
  body('match').isMongoId().withMessage('Invalid match id'),
  body('toUser').isMongoId().withMessage('Invalid user id'),
  body('score').isInt({ min: 1, max: 5 }).withMessage('Score must be between 1 and 5').toInt(),
  body('tags').optional().isArray({ max: 4 }).withMessage('Pick at most 4 tags'),
  body('tags.*').optional().isIn(RATING_TAGS).withMessage('Invalid tag'),
  body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Comment cannot exceed 300 characters'),
];

const updateRatingRules = [
  body('score').optional().isInt({ min: 1, max: 5 }).withMessage('Score must be between 1 and 5').toInt(),
  body('tags').optional().isArray({ max: 4 }).withMessage('Pick at most 4 tags'),
  body('tags.*').optional().isIn(RATING_TAGS).withMessage('Invalid tag'),
  body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Comment cannot exceed 300 characters'),
];

module.exports = {
  listMatchRules,
  findRules,
  completeRules,
  messageRules,
  listMessageRules,
  createRatingRules,
  updateRatingRules,
};
