/**
 * User controller - the logged-in user's own profile.
 * req.user is set by requireAuth, so every handler here is self-scoped and
 * cannot touch anyone else's account.
 */
'use strict';

const {
  User,
  Journey,
  SwapRequest,
  Match,
  Message,
  Rating,
  Group,
  BotUsage,
} = require('../models');
const { declineMatch } = require('../services/matchLifecycle');
const { recalculateTrust } = require('../services/trust');
const { ok } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Whitelist of fields a user may change about themselves. */
const EDITABLE = [
  'displayName',
  'gender',
  'language',
  'priorityCategory',
  'womenSafetyMode',
  'avatarUrl',
  'phoneLast4',
];

/** GET /api/users/me */
const getMe = asyncHandler(async (req, res) => {
  const [journeys, openRequests, completedMatches] = await Promise.all([
    Journey.countDocuments({ user: req.user._id }),
    SwapRequest.countDocuments({ user: req.user._id, status: 'open' }),
    Match.countDocuments({ 'participants.user': req.user._id, status: 'completed' }),
  ]);

  ok(res, {
    ...req.user.toJSON(),
    stats: { journeys, openRequests, completedMatches },
  });
});

/** PUT /api/users/me */
const updateMe = asyncHandler(async (req, res) => {
  const user = req.user;

  EDITABLE.forEach((field) => {
    if (req.body[field] === undefined) return;
    // An empty string means "clear this optional field".
    user[field] = req.body[field] === '' && ['gender', 'phoneLast4'].includes(field) ? undefined : req.body[field];
  });

  // Women safety mode matches women with women, so the user must be female
  // (same rule the request controller applies to womenOnly).
  if (user.womenSafetyMode && user.gender !== 'female') {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'womenSafetyMode', message: 'Women safety mode is available to women travellers' },
    ]);
  }

  await user.save(); // pre-save hook refreshes maskedName + badge
  ok(res, user.toJSON());
});

/**
 * DELETE /api/users/me
 * Right to erasure: removes the profile and everything that belongs to it.
 * Ratings *received* are kept anonymised-by-reference so others' trust
 * scores are not silently altered; ratings *given* are removed.
 */
const deleteMe = asyncHandler(async (req, res) => {
  const id = req.user._id;

  const journeys = await Journey.find({ user: id }).select('_id');
  const journeyIds = journeys.map((j) => j._id);

  // Decline every live match that still needed this user. declineMatch()
  // re-opens the OTHER passengers' requests so they can be matched again.
  const myRequestIds = (await SwapRequest.find({ user: id }).select('_id')).map((r) => r._id);
  const liveMatches = await Match.find({ 'participants.user': id, status: { $in: ['proposed', 'accepted'] } });
  for (const m of liveMatches) await declineMatch(m, id, myRequestIds);

  // People this user rated must have their trust recomputed once the ratings go.
  const ratedUserIds = await Rating.distinct('toUser', { fromUser: id });

  await Promise.all([
    SwapRequest.deleteMany({ user: id }),
    Journey.deleteMany({ _id: { $in: journeyIds } }),
    Message.deleteMany({ sender: id }),
    Rating.deleteMany({ fromUser: id }),
    Group.deleteMany({ owner: id }),
    BotUsage.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });
  for (const uid of ratedUserIds) await recalculateTrust(uid);

  ok(res, { deleted: true });
});

/** GET /api/users/:id/public - masked profile of another passenger */
const getPublicProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  ok(res, user.toPublicProfile());
});

module.exports = { getMe, updateMe, deleteMe, getPublicProfile };
