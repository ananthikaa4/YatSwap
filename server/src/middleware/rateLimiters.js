/**
 * Rate limiters.
 *
 *  apiLimiter     - broad protection for the whole /api surface
 *  botLimiter     - much stricter, because /api/bot/chat costs money (Groq)
 *  publicLimiter  - for the unauthenticated landing-page endpoints
 */
'use strict';

const rateLimit = require('express-rate-limit');
const env = require('../config/env');

/** Build a limiter that returns our standard error envelope. */
const make = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // Disabled during tests so the suite is not throttled.
    skip: () => env.isTest,
    handler: (_req, res) =>
      res.status(429).json({ success: false, message, errors: [] }),
  });

const apiLimiter = make({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 600,
  message: 'Too many requests. Please slow down and try again shortly.',
});

const botLimiter = make({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'YatriBot is catching its breath. Please wait a minute.',
});

const publicLimiter = make({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 40,
  message: 'Too many requests from this device. Please try again later.',
});

module.exports = { apiLimiter, botLimiter, publicLimiter };
