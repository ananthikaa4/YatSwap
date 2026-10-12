/**
 * Helpers that keep every successful response in the same envelope:
 *   { success: true, data: ... }
 *
 * Error responses are produced by middleware/errorHandler.js as:
 *   { success: false, message, errors }
 */
'use strict';

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const created = (res, data) => ok(res, data, 201);

module.exports = { ok, created };
