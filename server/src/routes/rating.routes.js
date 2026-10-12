/**
 * /api/ratings - ratings after a completed swap (full CRUD).
 */
'use strict';

const router = require('express').Router();
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { objectIdParam } = require('../validators/common.validators');
const { createRatingRules, updateRatingRules } = require('../validators/match.validators');
const ctrl = require('../controllers/rating.controller');

router.use(requireAuth);

router.post('/', validate(createRatingRules), ctrl.createRating);
router.get('/mine', ctrl.listMine);
router.get('/user/:userId', validate([objectIdParam('userId')]), ctrl.listForUser);
router
  .route('/:id')
  .put(validate([objectIdParam(), ...updateRatingRules]), ctrl.updateRating)
  .delete(validate([objectIdParam()]), ctrl.deleteRating);

module.exports = router;
