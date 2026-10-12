/**
 * /api/matches - matching engine, consent workflow and masked chat.
 */
'use strict';

const router = require('express').Router();
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { objectIdParam } = require('../validators/common.validators');
const v = require('../validators/match.validators');
const { botLimiter } = require('../middleware/rateLimiters');
const ctrl = require('../controllers/match.controller');

router.use(requireAuth);

router.post('/find/:requestId', validate(v.findRules), ctrl.findMatches);

router.get('/', validate(v.listMatchRules), ctrl.listMatches);
router.get('/:id', validate([objectIdParam()]), ctrl.getMatch);

router.patch('/:id/accept', validate([objectIdParam()]), ctrl.acceptMatch);
router.patch('/:id/decline', validate([objectIdParam()]), ctrl.declineMatch);
router.patch('/:id/complete', validate([objectIdParam(), ...v.completeRules]), ctrl.completeMatch);

router
  .route('/:id/messages')
  .get(validate([objectIdParam(), ...v.listMessageRules]), ctrl.listMessages)
  .post(validate([objectIdParam(), ...v.messageRules]), ctrl.sendMessage);

router.post(
  '/:id/messages/:messageId/translate',
  botLimiter, // translation calls Groq, so it shares the bot's stricter limit
  validate([objectIdParam(), objectIdParam('messageId')]),
  ctrl.translateMessage
);

module.exports = router;
