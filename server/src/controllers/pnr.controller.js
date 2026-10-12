/**
 * PNR controller.
 *
 * GET /api/pnr/:pnr/preview is PUBLIC (used by the landing page quick check),
 * so it returns only non-identifying information: train, class, status.
 * No passenger names, no coach/berth.
 */
'use strict';

const { getPnrProvider } = require('../services/pnr');
const { stationName } = require('../services/pnr/trainData');
const { ok } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Translate provider errors (plain Error with statusCode) into ApiErrors. */
async function lookup(pnr) {
  try {
    return await getPnrProvider().fetchPnr(pnr);
  } catch (e) {
    throw new ApiError(e.statusCode || 502, e.message || 'PNR lookup failed');
  }
}

const preview = asyncHandler(async (req, res) => {
  const t = await lookup(req.params.pnr);

  ok(res, {
    pnrLast4: t.pnr.slice(-4),
    trainNo: t.trainNo,
    trainName: t.trainName,
    journeyDate: t.journeyDate,
    travelClass: t.travelClass,
    from: { code: t.fromStn, name: stationName(t.fromStn) },
    to: { code: t.toStn, name: stationName(t.toStn) },
    departureTime: t.departureTime,
    bookingStatus: t.bookingStatus,
    chartPrepared: t.chartPrepared,
    passengerCount: t.passengers.length,
    // Only confirmed tickets may take part in swaps.
    eligibleForSwap: t.bookingStatus === 'CNF',
  });
});

module.exports = { preview, lookup };
