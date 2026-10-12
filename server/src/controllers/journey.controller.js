/**
 * Journey controller - full CRUD on the logged-in user's tickets.
 *
 *   GET    /api/journeys/lookup/:pnr  preview a PNR (all passengers) before saving
 *   POST   /api/journeys              create from { pnr, passengerIndex } or manual fields
 *   GET    /api/journeys              list (?scope=upcoming|past)
 *   GET    /api/journeys/:id          detail + coach peers for the CoachMap
 *   PUT    /api/journeys/:id          edit coach/berth/status/ticket image
 *   DELETE /api/journeys/:id          delete (and clean up its requests)
 */
'use strict';

const { Journey, SwapRequest } = require('../models');
const { lookup } = require('./pnr.controller');
const {
  journeyFieldsFromTicket,
  journeyFieldsFromManual,
  manualSeatHash,
} = require('../services/journey.service');
const {
  declineMatchesForRequests,
  hasAcceptedMatch,
} = require('../services/matchLifecycle');
const { stationName } = require('../services/pnr/trainData');
const { berthTypeFor } = require('../utils/berth');
const { daysFromToday, toDateOnly } = require('../utils/date');
const { sha256 } = require('../utils/privacy');
const { assertOwner } = require('../utils/ownership');
const { ok, created } = require('../utils/respond');
const { findPage, pageBody } = require('../utils/paginate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Shape returned to the client: model JSON + friendly station names. */
const present = (journey, extra = {}) => ({
  ...journey.toJSON(),
  fromName: stationName(journey.fromStn),
  toName: stationName(journey.toStn),
  ...extra,
});

/**
 * Other passengers in the same coach who have an OPEN request.
 * Only berth positions are returned - never who they are.
 */
async function coachPeers(journey) {
  const requests = await SwapRequest.find({
    trainNo: journey.trainNo,
    journeyDate: journey.journeyDate,
    status: 'open',
    user: { $ne: journey.user },
  }).populate('journey', 'coach berthNo berthType travelClass');

  // Coach names are not validated against the class, so also match the class.
  return requests
    .filter(
      (r) =>
        r.journey &&
        r.journey.coach === journey.coach &&
        r.journey.travelClass === journey.travelClass
    )
    .map((r) => ({
      berthNo: r.journey.berthNo,
      berthType: r.journey.berthType,
      wants: r.wantedBerthTypes,
    }));
}

/* ------------------------------------------------------------------ */

/** GET /api/journeys/lookup/:pnr */
const lookupPnr = asyncHandler(async (req, res) => {
  const ticket = await lookup(req.params.pnr);
  const pnrHash = sha256(ticket.pnr);

  // Tell the UI which passengers on this PNR are already registered.
  const taken = await Journey.find({ pnrHash }).select('passengerIndex user');
  const takenBy = new Map(taken.map((j) => [j.passengerIndex, String(j.user)]));

  ok(res, {
    pnrLast4: ticket.pnr.slice(-4),
    trainNo: ticket.trainNo,
    trainName: ticket.trainName,
    journeyDate: ticket.journeyDate,
    travelClass: ticket.travelClass,
    fromStn: ticket.fromStn,
    toStn: ticket.toStn,
    fromName: stationName(ticket.fromStn),
    toName: stationName(ticket.toStn),
    departureTime: ticket.departureTime,
    bookingStatus: ticket.bookingStatus,
    chartPrepared: ticket.chartPrepared,
    passengers: ticket.passengers.map((p, index) => {
      const owner = takenBy.get(index);
      return {
        index,
        name: p.name,
        coach: p.coach,
        berthNo: p.berthNo,
        berthType: p.berthType,
        status: p.status,
        eligible: p.status === 'CNF',
        alreadyAdded: owner ? (owner === String(req.user._id) ? 'you' : 'other') : null,
      };
    }),
  });
});

/** POST /api/journeys */
const createJourney = asyncHandler(async (req, res) => {
  let fields;

  if (req.body.pnr) {
    const ticket = await lookup(req.body.pnr);
    const index = Number(req.body.passengerIndex || 0);
    if (!ticket.passengers[index]) {
      throw ApiError.unprocessable('Validation failed', [
        { field: 'passengerIndex', message: 'That passenger is not on this PNR' },
      ]);
    }
    fields = journeyFieldsFromTicket(ticket, index);
  } else {
    fields = journeyFieldsFromManual(req.body);
  }

  if (fields.journeyDate < daysFromToday(0)) {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'journeyDate', message: 'This journey date is already in the past' },
    ]);
  }

  // Friendly 409 instead of a raw duplicate-key error.
  const clash = await Journey.findOne({
    pnrHash: fields.pnrHash,
    passengerIndex: fields.passengerIndex,
  }).select('user');
  if (clash) {
    throw ApiError.conflict(
      String(clash.user) === String(req.user._id)
        ? 'You have already added this ticket'
        : 'This seat is already registered to another YatSwap account'
    );
  }

  const journey = await Journey.create({ user: req.user._id, ...fields });
  created(res, present(journey));
});

/** GET /api/journeys  (?scope=upcoming|past & optional ?page=&limit=) */
const listJourneys = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  const today = daysFromToday(0);
  if (req.query.scope === 'upcoming') filter.journeyDate = { $gte: today };
  if (req.query.scope === 'past') filter.journeyDate = { $lt: today };

  const { docs: journeys, meta } = await findPage(Journey, filter, {
    sort: { journeyDate: 1, createdAt: 1 },
    req,
  });

  // Attach each journey's live request (if any) so the list can show a chip.
  const live = await SwapRequest.find({
    journey: { $in: journeys.map((j) => j._id) },
    status: { $in: ['open', 'matched'] },
  }).select('journey status wantedBerthTypes activeMatch');
  const byJourney = new Map(live.map((r) => [String(r.journey), r]));

  const items = journeys.map((j) => present(j, { activeRequest: byJourney.get(String(j._id)) || null }));
  ok(res, pageBody(items, meta));
});

/** GET /api/journeys/:id */
const getJourney = asyncHandler(async (req, res) => {
  const journey = assertOwner(await Journey.findById(req.params.id), req.user, 'Journey');

  const [requests, peers] = await Promise.all([
    SwapRequest.find({ journey: journey._id }).sort({ createdAt: -1 }),
    coachPeers(journey),
  ]);

  ok(res, present(journey, { requests, coachPeers: peers }));
});

/** PUT /api/journeys/:id */
const updateJourney = asyncHandler(async (req, res) => {
  const journey = assertOwner(await Journey.findById(req.params.id), req.user, 'Journey');

  const requestIds = (await SwapRequest.find({ journey: journey._id, status: { $in: ['open', 'matched'] } }).select('_id'))
    .map((r) => r._id);

  if (await hasAcceptedMatch(requestIds)) {
    throw ApiError.conflict('This journey is part of an accepted swap. Complete or cancel it first.');
  }

  const berthChanged =
    (req.body.coach && req.body.coach.toUpperCase() !== journey.coach) ||
    (req.body.berthNo !== undefined && Number(req.body.berthNo) !== journey.berthNo);

  if (req.body.coach) journey.coach = req.body.coach.toUpperCase();
  if (req.body.berthNo !== undefined) journey.berthNo = Number(req.body.berthNo);
  if (req.body.bookingStatus) journey.bookingStatus = req.body.bookingStatus;
  if (req.body.ticketImageUrl !== undefined) journey.ticketImageUrl = req.body.ticketImageUrl;
  // Only manual journeys may change date; PNR journeys trust the provider.
  if (req.body.journeyDate && journey.source === 'manual') {
    journey.journeyDate = toDateOnly(req.body.journeyDate);
  }

  // Berth geometry decides the type - never trust the client for this.
  journey.berthType = berthTypeFor(journey.travelClass, journey.berthNo);

  // A manual journey's identity IS its seat, so moving the berth or date has
  // to move the hash too - otherwise the unique { pnrHash, passengerIndex }
  // index would no longer guard the new seat. Check the target seat is free.
  if (journey.source === 'manual') {
    const seatHash = manualSeatHash(journey);
    if (seatHash !== journey.pnrHash) {
      const taken = await Journey.findOne({
        pnrHash: seatHash,
        passengerIndex: journey.passengerIndex,
        _id: { $ne: journey._id },
      }).select('user');
      if (taken) {
        throw ApiError.conflict(
          String(taken.user) === String(req.user._id)
            ? 'You have already added this seat'
            : 'This seat is already registered to another YatSwap account'
        );
      }
      journey.pnrHash = seatHash;
    }
  }

  await journey.save();

  // A different berth or a non-confirmed ticket invalidates pending proposals.
  if (berthChanged || journey.bookingStatus !== 'CNF') {
    await declineMatchesForRequests(requestIds, req.user._id);
    if (journey.bookingStatus !== 'CNF') {
      await SwapRequest.updateMany(
        { _id: { $in: requestIds } },
        { $set: { status: 'cancelled', activeMatch: null } }
      );
    } else {
      await SwapRequest.updateMany(
        { _id: { $in: requestIds }, status: 'matched' },
        { $set: { status: 'open', activeMatch: null } }
      );
    }
  }

  ok(res, present(journey));
});

/** DELETE /api/journeys/:id */
const deleteJourney = asyncHandler(async (req, res) => {
  const journey = assertOwner(await Journey.findById(req.params.id), req.user, 'Journey');

  const requestIds = (await SwapRequest.find({ journey: journey._id }).select('_id')).map((r) => r._id);
  if (await hasAcceptedMatch(requestIds)) {
    throw ApiError.conflict('This journey is part of an accepted swap. Complete or cancel it first.');
  }

  await declineMatchesForRequests(requestIds, req.user._id);
  await SwapRequest.deleteMany({ _id: { $in: requestIds } });
  await journey.deleteOne();

  ok(res, { deleted: true, id: journey._id, removedRequests: requestIds.length });
});

module.exports = {
  lookupPnr,
  createJourney,
  listJourneys,
  getJourney,
  updateJourney,
  deleteJourney,
};
