/**
 * Ownership guard used by every "my resource" controller.
 *
 *   404 -> the document does not exist
 *   403 -> it exists but belongs to someone else
 *
 * Returning 403 (rather than pretending it is 404) is what the brief asks
 * for and makes the rule easy to demonstrate in Postman.
 */
'use strict';

const ApiError = require('./ApiError');

/**
 * @param {import('mongoose').Document|null} doc
 * @param {{_id:any}} user  req.user
 * @param {string} label    used in the error message ("Journey", "Request")
 * @param {string} field    which field holds the owner id
 */
function assertOwner(doc, user, label = 'Resource', field = 'user') {
  if (!doc) throw ApiError.notFound(`${label} not found`);
  const owner = doc[field]?._id || doc[field];
  if (String(owner) !== String(user._id)) {
    throw ApiError.forbidden(`You can only change your own ${label.toLowerCase()}s`);
  }
  return doc;
}

module.exports = { assertOwner };
