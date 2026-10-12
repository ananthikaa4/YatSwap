/**
 * Match service - the database side of matching.
 *
 *  buildNodes()       open SwapRequests  ->  plain engine nodes
 *  runMatching()      load pool, call the pure engine, persist proposals
 *  completeMatch()    apply a finished swap: move berths, award points,
 *                     recompute trust
 *
 * Controllers stay thin; all multi-document workflows live here.
 */
'use strict';

const crypto = require('crypto');
const { Match, SwapRequest, Journey, User, Message } = require('../models');
const { planMatches, cycleKey } = require('./matchEngine');
const { recalculateTrust } = require('./trust');
const { isLowerBerth } = require('../utils/berth');

/** 6-char on-board confirmation code without look-alike characters (0/O, 1/I). */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function confirmCode() {
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** Post a system notice into a match's chat. */
function systemMessage(match, text) {
  return Message.create({
    match: match._id,
    sender: match.participants[0].user?._id || match.participants[0].user,
    text,
    isSystem: true,
  });
}

/** Convert populated SwapRequests into engine nodes (skip anything ineligible). */
function buildNodes(requests) {
  return requests
    .filter((r) => r.journey && r.user && r.journey.eligibleForSwap)
    .map((r) => ({
      id: String(r._id),
      userId: String(r.user._id),
      journeyId: String(r.journey._id),
      berth: {
        coach: r.journey.coach,
        berthNo: r.journey.berthNo,
        berthType: r.journey.berthType,
        travelClass: r.journey.travelClass,
      },
      wantedBerthTypes: r.wantedBerthTypes,
      wantedCoaches: r.wantedCoaches,
      sameCoachOnly: r.sameCoachOnly,
      womenOnly: r.womenOnly,
      allowChain: r.allowChain,
      gender: r.user.gender,
      priorityCategory: r.user.priorityCategory,
      trustScore: r.user.trustScore,
      createdAt: r.createdAt,
      groupId: r.group ? String(r.group) : null,
    }));
}

/**
 * Save one proposal. Requests are claimed with a conditional update
 * (status must still be "open"); if another request grabbed one of them in
 * the meantime, the proposal is rolled back. This keeps the rule
 * "a request is in at most one match" true even under concurrent calls.
 */
async function persistProposal(proposal, { trainNo, journeyDate, travelClass }) {
  const match = await Match.create({
    type: proposal.type,
    trainNo,
    journeyDate,
    travelClass,
    status: 'proposed',
    score: proposal.score,
    summary: proposal.summary,
    servesPriority: proposal.servesPriority,
    womenOnly: proposal.womenOnly,
    participants: proposal.participants.map((p) => ({ ...p, confirmCode: confirmCode() })),
  });

  const ids = proposal.requestIds;
  const claimed = await SwapRequest.updateMany(
    { _id: { $in: ids }, status: 'open' },
    { $set: { status: 'matched', activeMatch: match._id } }
  );

  if (claimed.modifiedCount !== ids.length) {
    await SwapRequest.updateMany(
      { _id: { $in: ids }, activeMatch: match._id },
      { $set: { status: 'open', activeMatch: null } }
    );
    await match.deleteOne();
    return null;
  }

  const intro = {
    direct: 'YatSwap found a direct swap for you. Review the details and accept if it works for you.',
    chain: `YatSwap found a ${proposal.length}-person chain swap. Everyone must accept before it is confirmed.`,
    regroup: 'YatSwap found a swap that helps a family sit together. Review the details and accept if it works for you.',
  }[proposal.type];
  await systemMessage(match, intro + (proposal.womenOnly ? ' This is a women-only match.' : ''));
  return match;
}

/**
 * Run the engine for one train + date and persist every selected proposal.
 * @returns {Promise<import('mongoose').Document[]>} newly created matches
 */
async function runMatching({ trainNo, journeyDate }) {
  const pool = await SwapRequest.find({ trainNo, journeyDate, status: 'open' })
    .populate('journey')
    .populate('user', 'gender priorityCategory trustScore');

  const nodes = buildNodes(pool);
  if (nodes.length < 2) return [];

  // Never re-propose the exact group of requests somebody already declined.
  const declined = await Match.find({ trainNo, journeyDate, status: 'declined' }).select('participants.request');
  const excludedKeys = new Set(declined.map((m) => cycleKey(m.participants.map((p) => p.request))));

  const plan = planMatches(nodes, { excludedKeys });
  const travelClassOf = new Map(nodes.map((n) => [n.id, n.berth.travelClass]));

  const created = [];
  for (const proposal of plan) {
    const match = await persistProposal(proposal, {
      trainNo,
      journeyDate,
      travelClass: travelClassOf.get(proposal.requestIds[0]),
    });
    if (match) created.push(match);
  }
  return created;
}

/**
 * Everyone confirmed on board: make the swap real.
 *  - match + requests -> completed
 *  - every journey now records the berth its owner received
 *  - +1 completed swap and +10 Yatri points for each participant
 *  - Good Samaritan: whoever handed a LOWER berth to a priority passenger
 *    gets +20 points and a Good Samaritan count
 *  - trust scores recomputed
 */
async function completeMatch(match) {
  match.status = 'completed';
  match.completedAt = new Date();
  await match.save();

  const n = match.participants.length;
  const userIds = match.participants.map((p) => p.user?._id || p.user);
  const users = await User.find({ _id: { $in: userIds } }).select('priorityCategory');
  const priorityOf = new Map(users.map((u) => [String(u._id), u.priorityCategory]));

  await SwapRequest.updateMany(
    { _id: { $in: match.participants.map((p) => p.request) } },
    { $set: { status: 'completed' } }
  );

  for (let i = 0; i < n; i += 1) {
    const p = match.participants[i];
    await Journey.updateOne(
      { _id: p.journey },
      { $set: { coach: p.getsBerth.coach, berthNo: p.getsBerth.berthNo, berthType: p.getsBerth.berthType } }
    );
  }

  await User.updateMany({ _id: { $in: userIds } }, { $inc: { completedSwaps: 1, yatriPoints: 10 } });

  const samaritans = [];
  match.participants.forEach((receiver, i) => {
    const receiverId = String(receiver.user?._id || receiver.user);
    const priority = priorityOf.get(receiverId);
    if (priority && priority !== 'none' && isLowerBerth(receiver.getsBerth.berthType)) {
      // Ring rule: participant i receives the berth of participant i+1.
      const giver = match.participants[(i + 1) % n];
      samaritans.push(giver.user?._id || giver.user);
    }
  });
  if (samaritans.length) {
    await User.updateMany({ _id: { $in: samaritans } }, { $inc: { goodSamaritanCount: 1, yatriPoints: 20 } });
  }

  for (const id of userIds) await recalculateTrust(id);

  await systemMessage(
    match,
    'Swap completed. Please inform the TTE about the exchange, then rate your co-passenger' +
      (n > 2 ? 's' : '') +
      '.' +
      (samaritans.length ? ' A Good Samaritan badge was awarded for giving a lower berth to a priority passenger.' : '')
  );

  return { samaritans };
}

module.exports = { buildNodes, runMatching, completeMatch, systemMessage, confirmCode };
