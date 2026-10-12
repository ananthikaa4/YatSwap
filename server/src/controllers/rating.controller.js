/**
 * Rating controller - full CRUD on ratings.
 *
 *   POST   /api/ratings                 rate a co-passenger after a COMPLETED swap
 *   GET    /api/ratings/user/:userId    a passenger's ratings + summary (masked raters)
 *   GET    /api/ratings/mine            ratings I have given
 *   PUT    /api/ratings/:id             edit my rating
 *   DELETE /api/ratings/:id             remove my rating
 *
 * Every write recomputes the rated user's trust score.
 */
'use strict';

const mongoose = require('mongoose');
const { Match, Rating } = require('../models');
const { recalculateTrust } = require('../services/trust');
const { assertOwner } = require('../utils/ownership');
const { ok, created } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const idOf = (ref) => String(ref?._id || ref);

/** POST /api/ratings */
const createRating = asyncHandler(async (req, res) => {
  const { match: matchId, toUser, score, tags = [], comment } = req.body;

  const match = await Match.findById(matchId);
  if (!match) throw ApiError.notFound('Match not found');
  if (!match.hasParticipant(req.user._id)) throw ApiError.forbidden('Only passengers in this match can rate it');
  if (match.status !== 'completed') throw ApiError.conflict('You can rate co-passengers once the swap is completed');

  if (String(toUser) === String(req.user._id)) {
    throw ApiError.unprocessable('Validation failed', [{ field: 'toUser', message: 'You cannot rate yourself' }]);
  }
  if (!match.participants.some((p) => idOf(p.user) === String(toUser))) {
    throw ApiError.unprocessable('Validation failed', [{ field: 'toUser', message: 'That passenger was not part of this swap' }]);
  }

  const existing = await Rating.findOne({ match: match._id, fromUser: req.user._id, toUser });
  if (existing) throw ApiError.conflict('You have already rated this passenger for this swap');

  const rating = await Rating.create({
    match: match._id,
    fromUser: req.user._id,
    toUser,
    score,
    tags: [...new Set(tags)],
    comment,
  });

  const result = await recalculateTrust(toUser);
  created(res, {
    rating,
    toUser: { id: toUser, trustScore: result?.user.trustScore, badge: result?.user.badge },
  });
});

/** GET /api/ratings/user/:userId */
const listForUser = asyncHandler(async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.params.userId);

  const [ratings, [summary], tagCounts] = await Promise.all([
    Rating.find({ toUser: userId }).sort({ createdAt: -1 }).limit(50).populate('fromUser', 'maskedName avatarUrl badge'),
    Rating.aggregate([
      { $match: { toUser: userId } },
      { $group: { _id: null, average: { $avg: '$score' }, count: { $sum: 1 } } },
    ]),
    Rating.aggregate([
      { $match: { toUser: userId } },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  ok(res, {
    summary: {
      average: summary ? Math.round(summary.average * 10) / 10 : 0,
      count: summary?.count || 0,
      tags: Object.fromEntries(tagCounts.map((t) => [t._id, t.count])),
    },
    ratings,
  });
});

/** GET /api/ratings/mine */
const listMine = asyncHandler(async (req, res) => {
  const ratings = await Rating.find({ fromUser: req.user._id })
    .sort({ createdAt: -1 })
    .populate('toUser', 'maskedName avatarUrl badge');
  ok(res, ratings);
});

/** PUT /api/ratings/:id */
const updateRating = asyncHandler(async (req, res) => {
  const rating = assertOwner(await Rating.findById(req.params.id), req.user, 'Rating', 'fromUser');

  if (req.body.score !== undefined) rating.score = req.body.score;
  if (req.body.tags !== undefined) rating.tags = [...new Set(req.body.tags)];
  if (req.body.comment !== undefined) rating.comment = req.body.comment;
  await rating.save();

  await recalculateTrust(rating.toUser);
  ok(res, rating);
});

/** DELETE /api/ratings/:id */
const deleteRating = asyncHandler(async (req, res) => {
  const rating = assertOwner(await Rating.findById(req.params.id), req.user, 'Rating', 'fromUser');
  await rating.deleteOne();
  await recalculateTrust(rating.toUser);
  ok(res, { deleted: true, id: rating._id });
});

module.exports = { createRating, listForUser, listMine, updateRating, deleteRating };
