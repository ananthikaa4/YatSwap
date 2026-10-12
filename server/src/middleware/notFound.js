/**
 * Catches any request that matched no route and turns it into a 404 that
 * flows through the central error handler (so the JSON shape stays uniform).
 */
'use strict';

const ApiError = require('../utils/ApiError');

const notFound = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

module.exports = notFound;
