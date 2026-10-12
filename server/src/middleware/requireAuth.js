/**
 * requireAuth - custom authentication middleware.
 *
 * Flow:
 *  1. Read the `Authorization: Bearer <token>` header.
 *  2. Verify the token with Supabase (`supabase.auth.getUser(token)`).
 *  3. Upsert the matching MongoDB User (linked by `supabaseId`) so the first
 *     login after signup automatically creates an application profile.
 *  4. Attach that Mongo document to `req.user` for every controller.
 *
 * Dev bypass: when Supabase keys are absent and DEV_AUTH_BYPASS=true the
 * middleware accepts a token of the form `dev:<email>`. That lets the whole
 * project be demoed (and tested with Jest) without network access. It is
 * refused outright in production.
 */
'use strict';

const env = require('../config/env');
const { getSupabaseUser, isConfigured } = require('../config/supabase');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { maskName } = require('../utils/privacy');

/** Pull the raw token out of the Authorization header. */
function extractToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Resolve a token to `{ id, email }`.
 * @returns {Promise<{id:string,email:string}|null>}
 */
async function resolveIdentity(token) {
  const isDevToken = token.startsWith('dev:');

  // Preferred path: a real Supabase session (dev tokens are not JWTs - skip the network call).
  if (isConfigured() && !isDevToken) {
    return getSupabaseUser(token);
  }

  if (isDevToken && env.devAuthBypass && !env.isProd) {
    const email = token.slice(4).trim().toLowerCase();
    if (!/^[\w.+-]+@[\w-]+\.[\w.]{2,}$/.test(email)) return null;

    // If this email already has a profile (e.g. a seeded user linked to a real
    // Supabase account), act as that profile instead of creating a duplicate.
    const existing = await User.findOne({ email }).select('supabaseId');
    if (existing) return { id: existing.supabaseId, email };

    // A stable fake Supabase id so repeat logins map to the same profile.
    return { id: `dev-${email}`, email };
  }

  return null;
}

/**
 * Find or create the Mongo profile for a verified identity.
 * This is the "upsert User on first login" step.
 */
async function upsertUser({ id, email }, req) {
  let user = await User.findOne({ supabaseId: id });
  if (user) {
    // Keep the email in sync if it changed in Supabase.
    if (email && user.email !== email) {
      user.email = email;
      await user.save();
    }
    return user;
  }

  // The client may send profile hints on the very first authenticated call.
  // Header is URI-encoded by the client so non-Latin names survive HTTP.
  let headerName = '';
  try {
    headerName = decodeURIComponent(req.headers['x-display-name'] || '').trim().slice(0, 60);
  } catch (_) {
    headerName = '';
  }
  const displayName =
    req.body?.displayName?.trim() ||
    (headerName.length >= 2 ? headerName : '') ||
    email.split('@')[0].padEnd(2, '_');

  user = await User.create({
    supabaseId: id,
    email,
    displayName,
    maskedName: maskName(displayName),
  });
  return user;
}

const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Missing Authorization bearer token');

  const identity = await resolveIdentity(token);
  if (!identity) throw ApiError.unauthorized('Invalid or expired session token');

  req.user = await upsertUser(identity, req);
  req.supabaseId = identity.id;
  next();
});

module.exports = requireAuth;
module.exports.extractToken = extractToken;
