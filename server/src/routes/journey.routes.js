/**
 * /api/journeys - the logged-in user's tickets (full CRUD).
 */
'use strict';

const router = require('express').Router();
const { query } = require('express-validator');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { objectIdParam, paginationRules, pnrParam } = require('../validators/common.validators');
const { createJourneyRules, updateJourneyRules } = require('../validators/journey.validators');
const ctrl = require('../controllers/journey.controller');

router.use(requireAuth);

// Must be declared before "/:id" so "lookup" is not parsed as an id.
router.get('/lookup/:pnr', validate([pnrParam]), ctrl.lookupPnr);

router
  .route('/')
  .get(
    validate([
      query('scope').optional().isIn(['upcoming', 'past']).withMessage('scope must be upcoming or past'),
      ...paginationRules,
    ]),
    ctrl.listJourneys
  )
  .post(validate(createJourneyRules), ctrl.createJourney);

router
  .route('/:id')
  .get(validate([objectIdParam()]), ctrl.getJourney)
  .put(validate([objectIdParam(), ...updateJourneyRules]), ctrl.updateJourney)
  .delete(validate([objectIdParam()]), ctrl.deleteJourney);

module.exports = router;
