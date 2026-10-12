/**
 * Match lifecycle helpers shared by the request, journey and match
 * controllers.
 *
 * Central rule: when a match falls through, every OTHER participant's
 * request goes back to "open" so the engine can find them a new partner.
 */
'use strict';

const { Match, SwapRequest } = require('../models');

/**
 * Decline a single match and release its participants' requests.
 * @param {import('mongoose').Document} match
 * @param {any} byUserId who caused the decline
 * @param {any[]} [skipRequestIds] requests that are being deleted/cancelled
 *        and therefore must NOT be re-opened
 */
async function declineMatch(match, byUserId, skipRequestIds = []) {
  const skip = new Set(skipRequestIds.map(String));

  match.status = 'declined';
  match.declinedBy = byUserId;
  await match.save();

  const toReopen = match.participants
    .map((p) => p.request)
    .filter((id) => !skip.has(String(id)));

  await SwapRequest.updateMany(
    { _id: { $in: toReopen }, status: 'matched', activeMatch: match._id },
    { $set: { status: 'open', activeMatch: null } }
  );
}

/**
 * Decline every live (proposed) match that involves any of `requestIds`.
 * Accepted matches are NOT touched - callers must refuse with 409 first.
 */
async function declineMatchesForRequests(requestIds, byUserId) {
  if (!requestIds.length) return 0;
  const matches = await Match.find({
    'participants.request': { $in: requestIds },
    status: 'proposed',
  });
  for (const m of matches) {
    await declineMatch(m, byUserId, requestIds);
  }
  return matches.length;
}

/** Is any of these requests locked into an ACCEPTED match? */
async function hasAcceptedMatch(requestIds) {
  if (!requestIds.length) return false;
  const count = await Match.countDocuments({
    'participants.request': { $in: requestIds },
    status: 'accepted',
  });
  return count > 0;
}

module.exports = { declineMatch, declineMatchesForRequests, hasAcceptedMatch };
