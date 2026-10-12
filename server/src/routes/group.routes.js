/**
 * /api/groups - family regroup.
 */
'use strict';

const router = require('express').Router();
const { body } = require('express-validator');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { objectIdParam } = require('../validators/common.validators');
const ctrl = require('../controllers/group.controller');

const createRules = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Group name must be 2-50 characters'),
  body('journeys').isArray({ min: 2, max: 6 }).withMessage('Choose 2 to 6 journeys'),
  body('journeys.*').isMongoId().withMessage('Invalid journey id'),
];

router.use(requireAuth);

router.route('/').get(ctrl.listGroups).post(validate(createRules), ctrl.createGroup);
router.route('/:id').get(validate([objectIdParam()]), ctrl.getGroup).delete(validate([objectIdParam()]), ctrl.deleteGroup);
router.post('/:id/regroup', validate([objectIdParam()]), ctrl.regroup);

module.exports = router;
