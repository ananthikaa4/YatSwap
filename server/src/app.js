/**
 * Express application factory.
 *
 * app.js builds and exports the app WITHOUT listening on a port. server.js
 * does the listening. This split lets Supertest import the app directly.
 *
 * Middleware order matters and reads top-to-bottom like a pipeline:
 *   security headers -> CORS -> body parsing -> logging -> rate limit
 *   -> static landing page -> Swagger docs -> /api routes -> 404 -> central error handler
 */
'use strict';

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const env = require('./config/env');
const swaggerUi = require('swagger-ui-express');
const apiRouter = require('./routes');
const openapi = require('./docs/openapi');
const { apiLimiter } = require('./middleware/rateLimiters');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Behind Render/Railway/Nginx the client IP arrives in X-Forwarded-For;
// trusting one proxy hop keeps the rate limiter keyed on the real client.
app.set('trust proxy', 1);

// ---- 1. Security headers --------------------------------------------------
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        // Landing page uses only same-origin scripts/styles (no inline JS).
        // Sketchfab entries are only for the on-demand 3D coach viewer (Viewer API + iframe).
        'script-src': ["'self'", 'https://static.sketchfab.com'],
        'frame-src': ["'self'", 'https://sketchfab.com'],
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': ["'self'", ...env.clientOrigins],
      },
    },
    // Allow the React app (other origin) to load Supabase-hosted images.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// ---- 2. CORS: only our own React client may call the API ------------------
app.use(
  cors({
    origin(origin, callback) {
      // Same-origin requests, curl and Postman send no Origin header.
      if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Display-Name'],
  })
);

// ---- 3. Body parsing (small limit: we never accept files in JSON) --------
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// ---- 4. HTTP request logging ---------------------------------------------
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

// ---- 5. Static vanilla landing page at "/" -------------------------------
app.use(
  '/',
  express.static(path.join(__dirname, '..', 'public', 'landing'), {
    index: 'index.html',
    maxAge: env.isProd ? '1h' : 0,
  })
);

// Public runtime config for the landing page ("Open App" button target).
app.get('/config.json', (_req, res) => {
  res.json({ success: true, data: { appUrl: env.clientOrigins[0] } });
});

// ---- 6. API documentation (Swagger UI) -----------------------------------
app.get('/api/docs.json', (_req, res) => res.json(openapi));
app.use(
  '/api/docs',
  swaggerUi.serve,
  swaggerUi.setup(openapi, {
    customSiteTitle: 'YatSwap API docs',
    swaggerOptions: { persistAuthorization: true, docExpansion: 'none', tagsSorter: 'alpha' },
  })
);

// ---- 7. REST API ----------------------------------------------------------
app.use('/api', apiLimiter, apiRouter);

// ---- 8. 404 + central error handler (must be last) -----------------------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
