/**
 * /api/requests - swap requests (full CRUD).
 */
'use strict';

const router = require('express').Router();
const { query } = require('express-validator');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { objectIdParam, paginationRules } = require('../validators/common.validators');
const { createRequestRules, updateRequestRules } = require('../validators/request.validators');
const { REQUEST_STATUSES } = require('../utils/constants');
const ctrl = require('../controllers/request.controller');

router.use(requireAuth);

router
  .route('/')
  .get(
    validate([
      query('status').optional().isIn(REQUEST_STATUSES).withMessage('Invalid status filter'),
      ...paginationRules,
    ]),
    ctrl.listRequests
  )
  .post(validate(createRequestRules), ctrl.createRequest);

router
  .route('/:id')
  .get(validate([objectIdParam()]), ctrl.getRequest)
  .put(validate([objectIdParam(), ...updateRequestRules]), ctrl.updateRequest)
  .delete(validate([objectIdParam()]), ctrl.deleteRequest);

module.exports = router;
