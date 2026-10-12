/**
 * SwapRequest controller - CRUD on "I want a different berth" requests.
 *
 * Business rules enforced here (on top of schema validation):
 *  - the journey must belong to the caller             -> 403
 *  - the ticket must be CNF and upcoming                -> 422
 *  - one live (open/matched) request per journey        -> 409
 *  - wanted berth types must exist in that class        -> 422
 *  - women-only matching is for women travellers        -> 422
 *  - requests locked in an ACCEPTED match can't change  -> 409
 */
'use strict';

const { Journey, SwapRequest } = require('../models');
const {
  declineMatchesForRequests,
  hasAcceptedMatch,
} = require('../services/matchLifecycle');
const { berthTypesForClass } = require('../utils/berth');
const { assertOwner } = require('../utils/ownership');
const { ok, created } = require('../utils/respond');
const { findPage, pageBody } = require('../utils/paginate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const JOURNEY_FIELDS =
  'trainNo trainName journeyDate travelClass coach berthNo berthType fromStn toStn bookingStatus';

const fieldError = (field, message) => ApiError.unprocessable('Validation failed', [{ field, message }]);

/** De-duplicate and upper-case a list of coaches. */
const cleanCoaches = (list = []) => [...new Set(list.map((c) => String(c).trim().toUpperCase()).filter(Boolean))];

/**
 * Validate wanted types/coaches against the journey; returns cleaned values.
 * Shared by create and update.
 */
function checkWants(journey, wantedBerthTypes, wantedCoaches) {
  const valid = berthTypesForClass(journey.travelClass);
  const wanted = [...new Set(wantedBerthTypes)];

  const invalid = wanted.filter((t) => !valid.includes(t));
  if (invalid.length) {
    throw fieldError(
      'wantedBerthTypes',
      `${invalid.join(', ')} does not exist in ${journey.travelClass}. Choose from ${valid.join(', ')}`
    );
  }

  const coaches = cleanCoaches(wantedCoaches);
  const onlyOwnType = wanted.length === 1 && wanted[0] === journey.berthType;
  const sameCoachTarget = coaches.length === 0 || coaches.every((c) => c === journey.coach);
  if (onlyOwnType && sameCoachTarget) {
    throw fieldError('wantedBerthTypes', `You already have a ${journey.berthType} berth in ${journey.coach}`);
  }

  return { wanted, coaches };
}

/* ------------------------------------------------------------------ */

/** POST /api/requests */
const createRequest = asyncHandler(async (req, res) => {
  const journey = assertOwner(await Journey.findById(req.body.journey), req.user, 'Journey');

  if (journey.bookingStatus !== 'CNF') {
    throw fieldError('journey', 'Only confirmed (CNF) tickets can be swapped');
  }
  if (journey.isPast) throw fieldError('journey', 'This journey has already departed');

  const live = await SwapRequest.findOne({ journey: journey._id, status: { $in: ['open', 'matched'] } });
  if (live) throw ApiError.conflict('This journey already has an active swap request. Edit that one instead.');

  const { wanted, coaches } = checkWants(journey, req.body.wantedBerthTypes, req.body.wantedCoaches);

  // Women safety mode is the default for users who switched it on.
  const womenOnly = req.body.womenOnly ?? req.user.womenSafetyMode;
  if (womenOnly && req.user.gender !== 'female') {
    throw fieldError('womenOnly', 'Women-only matching is available to women travellers. Set your gender in Profile.');
  }

  const request = await SwapRequest.create({
    user: req.user._id,
    journey: journey._id,
    trainNo: journey.trainNo,
    journeyDate: journey.journeyDate,
    wantedBerthTypes: wanted,
    wantedCoaches: coaches,
    sameCoachOnly: Boolean(req.body.sameCoachOnly),
    womenOnly: Boolean(womenOnly),
    allowChain: req.body.allowChain ?? true,
    reason: req.body.reason,
    group: req.body.group || null,
  });

  await request.populate('journey', JOURNEY_FIELDS);
  created(res, request);
});

/** GET /api/requests  (?status=... & optional ?page=&limit=) */
const listRequests = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const { docs: requests, meta } = await findPage(SwapRequest, filter, {
    sort: { createdAt: -1 },
    shape: (q) => q.populate('journey', JOURNEY_FIELDS).populate('activeMatch', 'type status'),
    req,
  });

  ok(res, pageBody(requests, meta));
});

/** GET /api/requests/:id */
const getRequest = asyncHandler(async (req, res) => {
  const request = await SwapRequest.findById(req.params.id)
    .populate('journey', JOURNEY_FIELDS)
    .populate('activeMatch', 'type status summary');
  assertOwner(request, req.user, 'Request');
  ok(res, request);
});

/** PUT /api/requests/:id */
const updateRequest = asyncHandler(async (req, res) => {
  const request = assertOwner(await SwapRequest.findById(req.params.id), req.user, 'Request');

  if (await hasAcceptedMatch([request._id])) {
    throw ApiError.conflict('This request is part of an accepted swap and can no longer be edited');
  }

  // --- cancellation ------------------------------------------------------
  if (req.body.status === 'cancelled') {
    if (!['open', 'matched'].includes(request.status)) {
      throw ApiError.conflict(`A ${request.status} request cannot be cancelled`);
    }
    await declineMatchesForRequests([request._id], req.user._id);
    request.status = 'cancelled';
    request.activeMatch = null;
    await request.save();
    await request.populate('journey', JOURNEY_FIELDS);
    return ok(res, request);
  }
  if (req.body.status && req.body.status !== request.status) {
    throw fieldError('status', 'Status can only be changed to "cancelled"');
  }

  // --- edits are only allowed while still open or merely proposed ---------
  if (!['open', 'matched'].includes(request.status)) {
    throw ApiError.conflict(`A ${request.status} request cannot be edited`);
  }

  const journey = await Journey.findById(request.journey);
  if (!journey) throw ApiError.notFound('The journey for this request no longer exists');

  if (req.body.wantedBerthTypes || req.body.wantedCoaches) {
    const { wanted, coaches } = checkWants(
      journey,
      req.body.wantedBerthTypes || request.wantedBerthTypes,
      req.body.wantedCoaches || request.wantedCoaches
    );
    request.wantedBerthTypes = wanted;
    request.wantedCoaches = coaches;
  }

  if (req.body.womenOnly === true && req.user.gender !== 'female') {
    throw fieldError('womenOnly', 'Women-only matching is available to women travellers');
  }

  ['sameCoachOnly', 'womenOnly', 'allowChain', 'reason'].forEach((f) => {
    if (req.body[f] !== undefined) request[f] = req.body[f];
  });

  // Changing what you want invalidates any proposal built on the old wants.
  if (request.status === 'matched') {
    await declineMatchesForRequests([request._id], req.user._id);
    request.status = 'open';
    request.activeMatch = null;
  }

  await request.save();
  await request.populate('journey', JOURNEY_FIELDS);
  ok(res, request);
});

/** DELETE /api/requests/:id */
const deleteRequest = asyncHandler(async (req, res) => {
  const request = assertOwner(await SwapRequest.findById(req.params.id), req.user, 'Request');

  if (await hasAcceptedMatch([request._id])) {
    throw ApiError.conflict('This request is part of an accepted swap. Decline the swap first.');
  }

  await declineMatchesForRequests([request._id], req.user._id);
  await request.deleteOne();
  ok(res, { deleted: true, id: request._id });
});

module.exports = { createRequest, listRequests, getRequest, updateRequest, deleteRequest };
