/**
 * Report controller - safety reports about another passenger.
 *
 *   POST /api/reports        { reported, match?, reason, details?, cancelMatch? }
 *   GET  /api/reports/mine   reports I have filed
 *
 * Rules:
 *  - you can only report someone you have been matched with (prevents abuse)
 *  - one report per reporter / reported / match                      -> 409
 *  - optional `cancelMatch` declines the live swap immediately (safety first)
 *  - with no admin panel in scope, a report is automatically UPHELD once
 *    3 different passengers have reported the same person; upheld reports
 *    cost 15 trust points each (see services/trust.js)
 */
'use strict';

const { Report, Match, User } = require('../models');
const { declineMatch } = require('../services/matchLifecycle');
const { systemMessage } = require('../services/matchService');
const { recalculateTrust } = require('../services/trust');
const { ok, created } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const AUTO_UPHOLD_THRESHOLD = 3;

/** POST /api/reports */
const createReport = asyncHandler(async (req, res) => {
  const { reported, match: matchId, reason, details, cancelMatch } = req.body;
  const me = req.user._id;

  if (String(reported) === String(me)) {
    throw ApiError.unprocessable('Validation failed', [{ field: 'reported', message: 'You cannot report yourself' }]);
  }
  const target = await User.findById(reported).select('_id');
  if (!target) throw ApiError.notFound('That passenger no longer exists');

  let match = null;
  if (matchId) {
    match = await Match.findById(matchId);
    if (!match) throw ApiError.notFound('Match not found');
    if (!match.hasParticipant(me)) throw ApiError.forbidden('You were not part of this match');
    if (!match.hasParticipant(reported)) {
      throw ApiError.unprocessable('Validation failed', [{ field: 'reported', message: 'That passenger was not in this match' }]);
    }
  } else {
    const shared = await Match.exists({ 'participants.user': { $all: [me, reported] } });
    if (!shared) throw ApiError.forbidden('You can only report passengers you have been matched with');
  }

  const duplicate = await Report.exists({ reporter: me, reported, match: match?._id || null });
  if (duplicate) throw ApiError.conflict('You have already reported this passenger');

  const report = await Report.create({ reporter: me, reported, match: match?._id || null, reason, details });

  // Safety first: optionally stop the swap right away.
  let matchCancelled = false;
  if (cancelMatch && match && ['proposed', 'accepted'].includes(match.status)) {
    await declineMatch(match, me);
    await systemMessage(match, 'This swap was cancelled for safety reasons. Please contact RPF (182) if you feel unsafe.');
    matchCancelled = true;
  }

  // Auto-uphold once enough independent passengers report the same person.
  const reporters = await Report.distinct('reporter', { reported, status: { $ne: 'rejected' } });
  let upheld = false;
  if (reporters.length >= AUTO_UPHOLD_THRESHOLD) {
    await Report.updateMany({ reported, status: 'open' }, { $set: { status: 'upheld' } });
    await recalculateTrust(reported);
    upheld = true;
  }

  created(res, {
    report: await Report.findById(report._id),
    matchCancelled,
    upheld,
    message: 'Thank you. Our team will review this report. In an emergency call RPF on 182.',
  });
});

/** GET /api/reports/mine */
const listMine = asyncHandler(async (req, res) => {
  const reports = await Report.find({ reporter: req.user._id })
    .sort({ createdAt: -1 })
    .populate('reported', 'maskedName avatarUrl');
  ok(res, reports);
});

module.exports = { createReport, listMine, AUTO_UPHOLD_THRESHOLD };
