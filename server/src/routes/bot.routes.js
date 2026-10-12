/**
 * /api/bot - YatriBot (Groq). Stricter rate limit than the rest of the API.
 */
'use strict';

const router = require('express').Router();
const { body } = require('express-validator');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const { botLimiter } = require('../middleware/rateLimiters');
const ctrl = require('../controllers/bot.controller');

const chatRules = [
  body('messages').isArray({ min: 1, max: 30 }).withMessage('messages must be a non-empty array'),
  body('messages.*.role').isIn(['user', 'assistant']).withMessage('role must be "user" or "assistant"'),
  body('messages.*.content')
    .isString()
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Each message must be 1-1000 characters'),
];

router.use(requireAuth);
router.get('/usage', ctrl.getUsage);
router.post('/chat', botLimiter, validate(chatRules), ctrl.chat);

module.exports = router;
