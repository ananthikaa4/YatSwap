/**
 * Wraps an async route handler so rejected promises reach Express'
 * error middleware instead of becoming unhandled rejections.
 *
 *   router.get('/', asyncHandler(async (req, res) => { ... }));
 */
'use strict';

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
