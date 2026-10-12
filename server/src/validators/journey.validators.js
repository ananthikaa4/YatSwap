/**
 * Validation rules for /api/journeys.
 *
 * A journey can be created two ways:
 *   A) { pnr: "1000000001" }            -> details fetched via PnrProvider
 *   B) full manual details              -> for tickets the provider misses
 * The custom `oneOf`-style check below enforces exactly that.
 */
'use strict';

const { body } = require('express-validator');
const { TRAVEL_CLASSES, BERTH_TYPES, BOOKING_STATUSES } = require('../utils/constants');

/** Manual fields - only required when no PNR was supplied. */
const requiredWhenManual = (chain) =>
  chain.if(body('pnr').not().exists({ values: 'falsy' }));

const createJourneyRules = [
  body('pnr')
    .optional({ values: 'falsy' })
    .trim()
    .matches(/^\d{10}$/)
    .withMessage('PNR must be exactly 10 digits'),
  body('passengerIndex')
    .optional()
    .isInt({ min: 0, max: 5 })
    .withMessage('passengerIndex must be between 0 and 5')
    .toInt(),

  requiredWhenManual(body('trainNo'))
    .matches(/^\d{5}$/)
    .withMessage('Train number must be exactly 5 digits'),
  requiredWhenManual(body('trainName'))
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage('Train name must be 3-80 characters'),
  requiredWhenManual(body('journeyDate'))
    .isISO8601()
    .withMessage('Journey date must be a valid date'),
  requiredWhenManual(body('travelClass'))
    .isIn(TRAVEL_CLASSES)
    .withMessage(`Class must be one of ${TRAVEL_CLASSES.join(', ')}`),
  requiredWhenManual(body('coach'))
    .trim()
    .matches(/^[A-Za-z]{1,2}\d{1,2}$/)
    .withMessage('Coach must look like S4, B1 or A2'),
  requiredWhenManual(body('berthNo'))
    .isInt({ min: 1, max: 120 })
    .withMessage('Berth number must be between 1 and 120')
    .toInt(),
  requiredWhenManual(body('fromStn'))
    .trim()
    .matches(/^[A-Za-z]{2,5}$/)
    .withMessage('From station code must be 2-5 letters'),
  requiredWhenManual(body('toStn'))
    .trim()
    .matches(/^[A-Za-z]{2,5}$/)
    .withMessage('To station code must be 2-5 letters'),

  body('berthType').optional({ values: 'falsy' }).isIn(BERTH_TYPES).withMessage('Invalid berth type'),
  body('bookingStatus').optional().isIn(BOOKING_STATUSES).withMessage('Invalid booking status'),
  body('ticketImageUrl').optional({ values: 'falsy' }).isURL().withMessage('ticketImageUrl must be a URL'),
];

/** On update only the editable accommodation fields are allowed. */
const updateJourneyRules = [
  body('coach')
    .optional()
    .trim()
    .matches(/^[A-Za-z]{1,2}\d{1,2}$/)
    .withMessage('Coach must look like S4, B1 or A2'),
  body('berthNo').optional().isInt({ min: 1, max: 120 }).withMessage('Invalid berth number').toInt(),
  body('berthType').optional().isIn(BERTH_TYPES).withMessage('Invalid berth type'),
  body('bookingStatus').optional().isIn(BOOKING_STATUSES).withMessage('Invalid booking status'),
  body('ticketImageUrl').optional({ values: 'falsy' }).isURL().withMessage('ticketImageUrl must be a URL'),
  body('journeyDate').optional().isISO8601().withMessage('Journey date must be a valid date'),
];

module.exports = { createJourneyRules, updateJourneyRules };
