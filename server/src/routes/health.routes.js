/**
 * /api/health - liveness + dependency status. Handy during a demo to show
 * which integrations are wired up.
 */
'use strict';

const router = require('express').Router();
const mongoose = require('mongoose');
const env = require('../config/env');
const { isConfigured: supabaseConfigured } = require('../config/supabase');
const { getPnrProvider } = require('../services/pnr');
const { ok } = require('../utils/respond');

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

router.get('/', (_req, res) => {
  ok(res, {
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv,
    services: {
      mongo: DB_STATES[mongoose.connection.readyState] || 'unknown',
      supabaseAuth: supabaseConfigured() ? 'configured' : 'dev-bypass',
      groq: env.groq.configured ? 'configured' : 'fallback',
      pnrProvider: getPnrProvider().name,
    },
  });
});

module.exports = router;
