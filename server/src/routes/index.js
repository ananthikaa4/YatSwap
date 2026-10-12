/**
 * API router - mounts every feature router under /api.
 * New features are added here (and only here), which keeps app.js short.
 */
'use strict';

const router = require('express').Router();

router.use('/health', require('./health.routes'));
router.use('/pnr', require('./pnr.routes'));
router.use('/contact', require('./contact.routes'));
router.use('/users', require('./user.routes'));
router.use('/journeys', require('./journey.routes'));
router.use('/requests', require('./request.routes'));
router.use('/matches', require('./match.routes'));
router.use('/ratings', require('./rating.routes'));
router.use('/bot', require('./bot.routes'));
router.use('/groups', require('./group.routes'));
router.use('/reports', require('./report.routes'));

module.exports = router;
