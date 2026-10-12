/**
 * Validation rules for the public contact form.
 * These mirror the client-side checks in the landing page's script.js -
 * the browser check is for UX, this one is the real gate.
 */
'use strict';

const { body } = require('express-validator');

const contactRules = [
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('subject').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Subject is too long'),
  body('message')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Message must be between 10 and 1000 characters'),
];

module.exports = { contactRules };
