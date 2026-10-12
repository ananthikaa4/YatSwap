/**
 * Opt-in pagination for list endpoints.
 *
 * Callers that pass neither `?page` nor `?limit` keep the original
 * response shape (a plain array), so existing clients are unaffected.
 * When either is present the response becomes:
 *
 *   { items: [...], page: 1, limit: 20, total: 37, pages: 2 }
 *
 * `paginationRules` in validators/common.validators.js has already
 * checked and coerced the two query parameters by the time this runs.
 */
'use strict';

const DEFAULT_LIMIT = 20;

/** Read the pagination request off `req.query`. */
function pageQuery(req) {
  const asked = req.query.page !== undefined || req.query.limit !== undefined;
  const page = req.query.page || 1;
  const limit = req.query.limit || DEFAULT_LIMIT;
  return { asked, page, limit, skip: (page - 1) * limit };
}

/**
 * Run a paginated find.
 * @param {import('mongoose').Model} Model
 * @param {object} filter      Mongo filter
 * @param {object} opts
 * @param {object} [opts.sort]
 * @param {(q: import('mongoose').Query) => import('mongoose').Query} [opts.shape]
 *        hook to add `.populate()` / `.select()` to the query
 * @param {object} opts.req
 * @returns {Promise<{ docs: any[], meta: null | { page, limit, total, pages } }>}
 */
async function findPage(Model, filter, { sort = {}, shape = (q) => q, req }) {
  const { asked, page, limit, skip } = pageQuery(req);

  if (!asked) {
    const docs = await shape(Model.find(filter).sort(sort));
    return { docs, meta: null };
  }

  const [docs, total] = await Promise.all([
    shape(Model.find(filter).sort(sort).skip(skip).limit(limit)),
    Model.countDocuments(filter),
  ]);
  return { docs, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

/** Shape the response: a bare array, or `{ items, ...meta }` when paginated. */
const pageBody = (items, meta) => (meta ? { items, ...meta } : items);

module.exports = { findPage, pageBody, pageQuery, DEFAULT_LIMIT };
