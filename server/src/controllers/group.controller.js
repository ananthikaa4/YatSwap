/**
 * Group controller - family / friends regrouping.
 *
 *   POST   /api/groups               create { name, journeys:[ids] } (my tickets, same train + date)
 *   GET    /api/groups               my groups
 *   GET    /api/groups/:id           detail + live regroup plan preview
 *   POST   /api/groups/:id/regroup   create swap requests for movers + run the matching engine
 *   DELETE /api/groups/:id           delete (cancels its still-open regroup requests)
 */
'use strict';

const { Group, Journey, SwapRequest } = require('../models');
const { planRegroup } = require('../services/regroup');
const { runMatching } = require('../services/matchService');
const { berthTypesForClass } = require('../utils/berth');
const { assertOwner } = require('../utils/ownership');
const { ok, created } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const JOURNEY_FIELDS = 'trainNo trainName journeyDate travelClass coach berthNo berthType fromStn toStn bookingStatus passengerName pnrLast4';

const fieldError = (field, message) => ApiError.unprocessable('Validation failed', [{ field, message }]);

/** Engine-friendly member list from populated journeys. */
const toMembers = (journeys) =>
  journeys.map((j) => ({
    journeyId: String(j._id),
    coach: j.coach,
    berthNo: j.berthNo,
    berthType: j.berthType,
    bay: j.bay,
    passengerName: j.passengerName,
  }));

/** Other passengers' open requests on the same train + date (potential helpers). */
async function loadHelpers(group) {
  const requests = await SwapRequest.find({
    trainNo: group.trainNo,
    journeyDate: group.journeyDate,
    status: 'open',
    user: { $ne: group.owner },
  }).populate('journey', 'coach berthType');

  return requests
    .filter((r) => r.journey)
    .map((r) => ({
      coach: r.journey.coach,
      berthType: r.journey.berthType,
      wantedBerthTypes: r.wantedBerthTypes,
      wantedCoaches: r.wantedCoaches,
      sameCoachOnly: r.sameCoachOnly,
    }));
}

/** Group + populated journeys + plan + each member's live request. */
async function presentGroup(group) {
  await group.populate('journeys', JOURNEY_FIELDS);
  const plan = planRegroup(toMembers(group.journeys), await loadHelpers(group));

  const requests = await SwapRequest.find({
    journey: { $in: group.journeys.map((j) => j._id) },
    status: { $in: ['open', 'matched', 'completed'] },
  }).select('journey status activeMatch wantedCoaches group');
  const byJourney = Object.fromEntries(requests.map((r) => [String(r.journey), r]));

  return { ...group.toJSON(), plan, memberRequests: byJourney };
}

/* ------------------------------------------------------------------ */

/** POST /api/groups */
const createGroup = asyncHandler(async (req, res) => {
  const ids = [...new Set(req.body.journeys.map(String))];
  const journeys = await Journey.find({ _id: { $in: ids } });

  if (journeys.length !== ids.length) throw fieldError('journeys', 'One or more journeys were not found');
  if (journeys.some((j) => String(j.user) !== String(req.user._id))) {
    throw ApiError.forbidden('You can only group journeys you have added to your account');
  }

  const first = journeys[0];
  const sameTrip = journeys.every(
    (j) => j.trainNo === first.trainNo && j.journeyDate.getTime() === first.journeyDate.getTime() && j.travelClass === first.travelClass
  );
  if (!sameTrip) throw fieldError('journeys', 'All members must be on the same train, date and class');
  if (journeys.some((j) => j.isPast)) throw fieldError('journeys', 'This journey has already departed');

  const clash = await Group.findOne({ journeys: { $in: ids } }).select('name');
  if (clash) throw ApiError.conflict(`A journey is already in the group "${clash.name}"`);

  const group = await Group.create({
    owner: req.user._id,
    name: req.body.name,
    journeys: ids,
    trainNo: first.trainNo,
    journeyDate: first.journeyDate,
  });
  created(res, await presentGroup(group));
});

/** GET /api/groups */
const listGroups = asyncHandler(async (req, res) => {
  const groups = await Group.find({ owner: req.user._id }).sort({ createdAt: -1 }).populate('journeys', JOURNEY_FIELDS);
  ok(res, groups);
});

/** GET /api/groups/:id */
const getGroup = asyncHandler(async (req, res) => {
  const group = assertOwner(await Group.findById(req.params.id), req.user, 'Group', 'owner');
  ok(res, await presentGroup(group));
});

/** POST /api/groups/:id/regroup */
const regroup = asyncHandler(async (req, res) => {
  const group = assertOwner(await Group.findById(req.params.id), req.user, 'Group', 'owner');
  await group.populate('journeys');
  const journeys = group.journeys;
  if (!journeys.length) throw fieldError('journeys', 'This group has no journeys');

  const plan = planRegroup(toMembers(journeys), await loadHelpers(group));
  group.targetCoach = plan.targetCoach;
  await group.save();

  if (plan.together) {
    return ok(res, { group: await presentGroup(group), plan, requests: [], skipped: [], matches: [], message: 'Everyone is already in the same coach.' });
  }

  const anyType = berthTypesForClass(journeys[0].travelClass);
  const requests = [];
  const skipped = [];

  for (const mover of plan.movers) {
    const journey = journeys.find((j) => String(j._id) === mover.journeyId);
    if (!journey.eligibleForSwap) {
      skipped.push({ journeyId: mover.journeyId, reason: `Ticket is ${journey.bookingStatus}; only confirmed berths can move` });
      continue;
    }

    const live = await SwapRequest.findOne({ journey: journey._id, status: { $in: ['open', 'matched'] } });
    if (live?.status === 'matched') {
      skipped.push({ journeyId: mover.journeyId, reason: 'Already part of a proposed swap' });
      continue;
    }

    const fields = {
      wantedBerthTypes: anyType,
      wantedCoaches: [plan.targetCoach],
      sameCoachOnly: false,
      womenOnly: Boolean(req.user.womenSafetyMode),
      allowChain: true,
      group: group._id,
      reason: `Family regroup: moving to ${plan.targetCoach} to sit with "${group.name}"`,
    };

    if (live) {
      Object.assign(live, fields);
      await live.save();
      requests.push({ id: live._id, journeyId: mover.journeyId, action: 'updated' });
    } else {
      const r = await SwapRequest.create({
        user: req.user._id,
        journey: journey._id,
        trainNo: journey.trainNo,
        journeyDate: journey.journeyDate,
        ...fields,
      });
      requests.push({ id: r._id, journeyId: mover.journeyId, action: 'created' });
    }
  }

  // Try to match straight away.
  const groupRequestIds = new Set(requests.map((r) => String(r.id)));
  const newMatches = await runMatching({ trainNo: group.trainNo, journeyDate: group.journeyDate });
  const matches = newMatches
    .filter((m) => m.participants.some((p) => groupRequestIds.has(String(p.request))))
    .map((m) => ({ id: m._id, type: m.type, summary: m.summary }));

  ok(res, {
    group: await presentGroup(group),
    plan,
    requests,
    skipped,
    matches,
    message: matches.length
      ? `${matches.length} swap${matches.length > 1 ? 's' : ''} proposed to bring the group together in ${plan.targetCoach}.`
      : `Requests created. We will match the family into ${plan.targetCoach} as passengers there join.`,
  });
});

/** DELETE /api/groups/:id */
const deleteGroup = asyncHandler(async (req, res) => {
  const group = assertOwner(await Group.findById(req.params.id), req.user, 'Group', 'owner');
  const cancelled = await SwapRequest.updateMany({ group: group._id, status: 'open' }, { $set: { status: 'cancelled' } });
  await group.deleteOne();
  ok(res, { deleted: true, id: group._id, cancelledRequests: cancelled.modifiedCount });
});

module.exports = { createGroup, listGroups, getGroup, regroup, deleteGroup };
