/**
 * Trust score
 * ===========
 *
 *   score = 50                                  (everyone starts neutral)
 *         + 5 per completed swap, max +30       (verified on-board swaps)
 *         + (averageRating - 3) * 5             (only once rated; 5★ = +10, 1★ = -10)
 *         - 10 per rating tagged "no-show"      (reliability)
 *         - 15 per upheld safety report
 *   clamped to 0..100
 *
 *   badge: < 60 "new", 60-84 "trusted", >= 85 "super"
 *
 * `computeTrustScore` is pure (unit-tested); `recalculateTrust` gathers the
 * inputs from MongoDB and saves the result on the user.
 */
'use strict';

const { User, Rating, Report } = require('../models');

function computeTrustScore({
  completedSwaps = 0,
  avgRating = 0,
  ratingCount = 0,
  noShowTags = 0,
  upheldReports = 0,
} = {}) {
  let score = 50;
  score += Math.min(30, 5 * completedSwaps);
  if (ratingCount > 0) score += (avgRating - 3) * 5;
  score -= 10 * noShowTags;
  score -= 15 * upheldReports;
  return Math.round(Math.max(0, Math.min(100, score)));
}

function badgeFor(score) {
  if (score >= 85) return 'super';
  if (score >= 60) return 'trusted';
  return 'new';
}

/** Recompute and persist a user's trust score, rating average and badge. */
async function recalculateTrust(userId) {
  const user = await User.findById(userId);
  if (!user) return null;

  const [agg] = await Rating.aggregate([
    { $match: { toUser: user._id } },
    {
      $group: {
        _id: null,
        avg: { $avg: '$score' },
        count: { $sum: 1 },
        noShows: { $sum: { $cond: [{ $in: ['no-show', '$tags'] }, 1, 0] } },
      },
    },
  ]);
  const upheldReports = await Report.countDocuments({ reported: user._id, status: 'upheld' });

  const inputs = {
    completedSwaps: user.completedSwaps,
    avgRating: agg?.avg || 0,
    ratingCount: agg?.count || 0,
    noShowTags: agg?.noShows || 0,
    upheldReports,
  };

  user.trustScore = computeTrustScore(inputs);
  user.badge = badgeFor(user.trustScore);
  user.ratingCount = inputs.ratingCount;
  user.ratingAverage = Math.round(inputs.avgRating * 10) / 10;
  await user.save();
  return { user, inputs };
}

module.exports = { computeTrustScore, badgeFor, recalculateTrust };
