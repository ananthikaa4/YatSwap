/**
 * /api/users - profile of the authenticated user.
 */
'use strict';

const router = require('express').Router();
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { updateMeRules } = require('../validators/user.validators');
const { objectIdParam } = require('../validators/common.validators');
const ctrl = require('../controllers/user.controller');

// Every route below needs a valid Supabase session.
router.use(requireAuth);

router
  .route('/me')
  .get(ctrl.getMe)
  .put(validate(updateMeRules), ctrl.updateMe)
  .delete(ctrl.deleteMe);

router.get('/:id/public', validate([objectIdParam('id')]), ctrl.getPublicProfile);

module.exports = router;
