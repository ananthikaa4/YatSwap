/**
 * Match controller.
 *
 *   POST  /api/matches/find/:requestId   run the engine for that request's train + date
 *   GET   /api/matches                   my matches (?status=)
 *   GET   /api/matches/:id               detail (participants only)
 *   PATCH /api/matches/:id/accept        give my consent
 *   PATCH /api/matches/:id/decline       back out (everyone else's request re-opens)
 *   PATCH /api/matches/:id/complete      on-board confirmation with the giver's code
 *   GET   /api/matches/:id/messages      masked chat (?after=ISO for polling)
 *   POST  /api/matches/:id/messages
 *
 * Every :id route enforces "participants only" -> 403 for anyone else.
 */
'use strict';

const { Match, SwapRequest, Journey, Message, Rating } = require('../models');
const { runMatching, completeMatch, systemMessage } = require('../services/matchService');
const { declineMatch } = require('../services/matchLifecycle');
const { translateText } = require('../services/yatriBot');
const { assertOwner } = require('../utils/ownership');
const { ok, created } = require('../utils/respond');
const { findPage, pageBody } = require('../utils/paginate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Only masked, non-identifying fields of other passengers ever leave the server. */
const PUBLIC_USER_FIELDS =
  'maskedName avatarUrl gender language priorityCategory trustScore badge completedSwaps ratingAverage ratingCount';

const idOf = (ref) => String(ref?._id || ref);

/** Load a match and enforce participant-only access. */
async function loadForParticipant(id, user) {
  const match = await Match.findById(id);
  if (!match) throw ApiError.notFound('Match not found');
  if (!match.hasParticipant(user._id)) throw ApiError.forbidden('Only passengers in this match can see it');
  return match;
}

const myIndex = (match, user) => match.participants.findIndex((p) => idOf(p.user) === String(user._id));

/**
 * Shape a match for the current user:
 *  - other participants' confirmation codes are removed
 *  - `me`, `receiveFrom` (whose berth I get) and `giveTo` (who gets mine) are added
 */
function present(match, user, extra = {}) {
  const obj = match.toJSON();
  const n = obj.participants.length;
  const mine = obj.participants.findIndex((p) => idOf(p.user) === String(user._id));

  obj.participants = obj.participants.map((p, i) => {
    const { confirmCode, ...rest } = p;
    return i === mine ? { ...rest, confirmCode, isMe: true } : { ...rest, isMe: false };
  });

  obj.myIndex = mine;
  obj.me = obj.participants[mine] || null;
  obj.receiveFrom = mine >= 0 ? obj.participants[(mine + 1) % n] : null;
  obj.giveTo = mine >= 0 ? obj.participants[(mine - 1 + n) % n] : null;
  obj.acceptedCount = obj.participants.filter((p) => p.accepted).length;
  obj.confirmedCount = obj.participants.filter((p) => p.confirmedOnBoard).length;
  return { ...obj, ...extra };
}

/** Re-read a match with the populated fields the UI needs, then present it. */
async function respondWith(res, matchId, user, status = 200) {
  const match = await Match.findById(matchId)
    .populate('participants.user', PUBLIC_USER_FIELDS)
    .populate('participants.journey', 'trainName fromStn toStn');

  const ratings = await Rating.find({ match: matchId, fromUser: user._id }).select('toUser score');
  const body = present(match, user, {
    ratedUserIds: ratings.map((r) => String(r.toUser)),
    trainName: match.participants[0]?.journey?.trainName || '',
  });
  return status === 201 ? created(res, body) : ok(res, body);
}

/* ------------------------------------------------------------------ */

/** POST /api/matches/find/:requestId */
const findMatches = asyncHandler(async (req, res) => {
  const request = assertOwner(await SwapRequest.findById(req.params.requestId), req.user, 'Request');

  if (request.status === 'matched' && request.activeMatch) {
    return respondWith(res, request.activeMatch, req.user);
  }
  if (request.status !== 'open') {
    throw ApiError.conflict(`A ${request.status} request cannot be matched`);
  }

  const journey = await Journey.findById(request.journey);
  if (!journey || !journey.eligibleForSwap) {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'journey', message: 'Only confirmed, upcoming journeys can be matched' },
    ]);
  }

  const newMatches = await runMatching({ trainNo: request.trainNo, journeyDate: request.journeyDate });
  const mine = newMatches.find((m) => m.participants.some((p) => idOf(p.request) === String(request._id)));

  if (!mine) {
    return ok(res, {
      match: null,
      created: newMatches.length,
      message:
        'No match yet. Your request stays open and we will match you as more passengers on this train join.',
    });
  }
  return respondWith(res, mine._id, req.user, 201);
});

/** GET /api/matches  (?status=... & optional ?page=&limit=) */
const listMatches = asyncHandler(async (req, res) => {
  const filter = { 'participants.user': req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const { docs: matches, meta } = await findPage(Match, filter, {
    sort: { updatedAt: -1 },
    shape: (q) =>
      q
        .populate('participants.user', PUBLIC_USER_FIELDS)
        .populate('participants.journey', 'trainName fromStn toStn'),
    req,
  });

  const items = matches.map((m) =>
    present(m, req.user, { trainName: m.participants[0]?.journey?.trainName || '' })
  );
  ok(res, pageBody(items, meta));
});

/** GET /api/matches/:id */
const getMatch = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  return respondWith(res, match._id, req.user);
});

/** PATCH /api/matches/:id/accept */
const acceptMatch = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  if (match.status !== 'proposed') throw ApiError.conflict(`This match is already ${match.status}`);

  const me = match.participants[myIndex(match, req.user)];
  if (!me.accepted) {
    // Make sure my ticket is still valid before I commit.
    const journey = await Journey.findById(me.journey);
    if (!journey?.eligibleForSwap) {
      throw ApiError.unprocessable('Validation failed', [
        { field: 'journey', message: 'Your ticket is no longer eligible (not confirmed or already departed)' },
      ]);
    }

    me.accepted = true;
    me.acceptedAt = new Date();
    const everyone = match.participants.every((p) => p.accepted);
    if (everyone) match.status = 'accepted';
    await match.save();

    await systemMessage(
      match,
      everyone
        ? 'Everyone has accepted. Meet in the coach, show each other your confirmation codes, swap berths and inform the TTE.'
        : `${req.user.maskedName} accepted (${match.participants.filter((p) => p.accepted).length}/${match.participants.length}).`
    );
  }

  return respondWith(res, match._id, req.user);
});

/** PATCH /api/matches/:id/decline */
const declineMatchHandler = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  if (!['proposed', 'accepted'].includes(match.status)) {
    throw ApiError.conflict(`A ${match.status} match cannot be declined`);
  }

  await declineMatch(match, req.user._id);
  await systemMessage(match, `${req.user.maskedName} declined this swap. Everyone's requests are open again.`);
  return respondWith(res, match._id, req.user);
});

/**
 * PATCH /api/matches/:id/complete   body: { code }
 * I type the code shown by the passenger whose berth I am receiving.
 * When every participant has confirmed, the swap is completed.
 */
const completeMatchHandler = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  if (match.status !== 'accepted') {
    throw ApiError.conflict(
      match.status === 'completed' ? 'This swap is already completed' : 'Everyone must accept before confirming on board'
    );
  }

  const i = myIndex(match, req.user);
  const me = match.participants[i];
  const giver = match.participants[(i + 1) % match.participants.length];

  if (me.confirmedOnBoard) return respondWith(res, match._id, req.user);

  if (req.body.code !== giver.confirmCode) {
    throw ApiError.unprocessable('Validation failed', [
      { field: 'code', message: 'That code does not match. Ask the passenger whose berth you are taking.' },
    ]);
  }

  me.confirmedOnBoard = true;
  await match.save();

  const done = match.participants.every((p) => p.confirmedOnBoard);
  if (done) {
    await completeMatch(match);
  } else {
    await systemMessage(
      match,
      `${req.user.maskedName} confirmed on board (${match.participants.filter((p) => p.confirmedOnBoard).length}/${match.participants.length}).`
    );
  }
  return respondWith(res, match._id, req.user);
});

/* ---------------- masked chat ---------------- */

/** Block things that break the rules or the masking. */
const PHONE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]{2,}/;
const MONEY = /(₹\s?\d|\brs\.?\s?\d|\brupees?\b|\bupi\b|\bg ?pay\b|\bpaytm\b|\bphone ?pe\b)/i;

function checkMessageSafety(text) {
  if (PHONE.test(text) || EMAIL.test(text)) {
    return 'For your safety, phone numbers and emails cannot be shared in chat. Meet in the coach instead.';
  }
  if (MONEY.test(text)) {
    return 'Paid swaps are not allowed on YatSwap. Messages about payments are blocked.';
  }
  return '';
}

/** GET /api/matches/:id/messages?after=ISO */
const listMessages = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);

  const filter = { match: match._id };
  if (req.query.after) filter.createdAt = { $gt: new Date(req.query.after) };

  const messages = await Message.find(filter)
    .sort({ createdAt: 1 })
    .limit(200)
    .populate('sender', 'maskedName avatarUrl');

  ok(res, {
    messages,
    canSend: ['proposed', 'accepted'].includes(match.status),
    status: match.status,
  });
});

/** POST /api/matches/:id/messages */
const sendMessage = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  if (!['proposed', 'accepted'].includes(match.status)) {
    throw ApiError.conflict(`Chat is closed because this match is ${match.status}`);
  }

  const problem = checkMessageSafety(req.body.text);
  if (problem) throw ApiError.unprocessable('Validation failed', [{ field: 'text', message: problem }]);

  const message = await Message.create({
    match: match._id,
    sender: req.user._id,
    text: req.body.text,
    language: req.user.language,
  });
  await message.populate('sender', 'maskedName avatarUrl');
  created(res, message);
});

/**
 * POST /api/matches/:id/messages/:messageId/translate
 * Translates a chat message into the reader's profile language (Groq),
 * caching the result on the message so it is only translated once.
 */
const translateMessage = asyncHandler(async (req, res) => {
  const match = await loadForParticipant(req.params.id, req.user);
  const message = await Message.findOne({ _id: req.params.messageId, match: match._id });
  if (!message) throw ApiError.notFound('Message not found');

  const target = req.user.language || 'en';
  if (message.language === target) return ok(res, { id: message._id, language: target, text: message.text, cached: true });

  const cached = message.translations?.get(target);
  if (cached) return ok(res, { id: message._id, language: target, text: cached, cached: true });

  const translated = await translateText(message.text, message.language, target);
  if (!translated) throw new ApiError(503, 'Translation is unavailable right now. Please try again later.');

  message.translations.set(target, translated);
  await message.save();
  ok(res, { id: message._id, language: target, text: translated, cached: false });
});

module.exports = {
  translateMessage,
  findMatches,
  listMatches,
  getMatch,
  acceptMatch,
  declineMatch: declineMatchHandler,
  completeMatch: completeMatchHandler,
  listMessages,
  sendMessage,
  checkMessageSafety,
};
