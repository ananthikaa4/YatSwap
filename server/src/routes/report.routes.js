/**
 * /api/reports - safety reports.
 */
'use strict';

const router = require('express').Router();
const { body } = require('express-validator');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { REPORT_REASONS } = require('../utils/constants');
const ctrl = require('../controllers/report.controller');

const createRules = [
  body('reported').isMongoId().withMessage('Invalid passenger id'),
  body('match').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid match id'),
  body('reason').isIn(REPORT_REASONS).withMessage(`Reason must be one of: ${REPORT_REASONS.join(', ')}`),
  body('details').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Details cannot exceed 500 characters'),
  body('cancelMatch').optional().isBoolean().toBoolean(),
];

router.use(requireAuth);
router.post('/', validate(createRules), ctrl.createReport);
router.get('/mine', ctrl.listMine);

module.exports = router;
