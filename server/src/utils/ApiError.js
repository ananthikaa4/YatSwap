/**
 * Operational (expected) HTTP error.
 *
 * Controllers throw these; the central error handler turns them into a
 * `{ success:false, message, errors }` JSON response with the right status.
 */
'use strict';

class ApiError extends Error {
  /**
   * @param {number} statusCode e.g. 404
   * @param {string} message human readable message
   * @param {Array}  [errors]  optional field-level error list
   */
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(msg = 'Bad request', errors) {
    return new ApiError(400, msg, errors);
  }
  static unauthorized(msg = 'Authentication required') {
    return new ApiError(401, msg);
  }
  static forbidden(msg = 'You are not allowed to do that') {
    return new ApiError(403, msg);
  }
  static notFound(msg = 'Resource not found') {
    return new ApiError(404, msg);
  }
  static conflict(msg = 'Resource already exists') {
    return new ApiError(409, msg);
  }
  static unprocessable(msg = 'Validation failed', errors) {
    return new ApiError(422, msg, errors);
  }
  static tooManyRequests(msg = 'Too many requests') {
    return new ApiError(429, msg);
  }
}

module.exports = ApiError;
