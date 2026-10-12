/**
 * /api/pnr - public PNR preview for the landing page.
 */
'use strict';

const router = require('express').Router();
const validate = require('../middleware/validate');
const { pnrParam } = require('../validators/common.validators');
const { publicLimiter } = require('../middleware/rateLimiters');
const ctrl = require('../controllers/pnr.controller');

router.get('/:pnr/preview', publicLimiter, validate([pnrParam]), ctrl.preview);

module.exports = router;
