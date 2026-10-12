/**
 * /api/contact - public contact form endpoint.
 */
'use strict';

const router = require('express').Router();
const validate = require('../middleware/validate');
const { publicLimiter } = require('../middleware/rateLimiters');
const { contactRules } = require('../validators/contact.validators');
const ctrl = require('../controllers/contact.controller');

router.post('/', publicLimiter, validate(contactRules), ctrl.createContact);

module.exports = router;
