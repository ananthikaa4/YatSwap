/**
 * Central error handler - the single place that formats error responses.
 *
 * It translates framework-specific failures into the right HTTP status:
 *   ApiError                -> its own statusCode
 *   Mongoose ValidationError -> 422 + per-field messages
 *   Mongoose CastError       -> 400 (malformed ObjectId)
 *   Mongo duplicate key      -> 409
 *   anything else            -> 500 (details hidden in production)
 */
'use strict';

const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let errors = err.errors || [];

  // --- Mongoose schema validation ------------------------------------------
  if (err.name === 'ValidationError') {
    statusCode = 422;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // --- Bad ObjectId in the URL ---------------------------------------------
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for "${err.path}"`;
    errors = [{ field: err.path, message: `"${err.value}" is not a valid id` }];
  }

  // --- Unique index violation ----------------------------------------------
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'record';
    message = `A record with this ${field} already exists`;
    errors = [{ field, message: 'Must be unique' }];
  }

  // --- JSON body parse failure ---------------------------------------------
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body is not valid JSON';
  }

  // Log unexpected failures; operational ApiErrors are expected and quiet.
  const unexpected = statusCode >= 500 || !(err instanceof ApiError);
  if (unexpected && !env.isTest) {
    // eslint-disable-next-line no-console
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  const payload = { success: false, message, errors };
  // Stack traces are useful while developing, never in production.
  if (!env.isProd && statusCode >= 500) payload.stack = err.stack;

  res.status(statusCode).json(payload);
}

module.exports = errorHandler;
