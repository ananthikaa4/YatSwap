/**
 * Data retention - "journey data is deleted after the trip".
 *
 * A journey is purged RETENTION_DAYS after its travel date, together with
 * its swap requests and the chat messages of matches on that journey.
 * What is kept (anonymous enough to stay useful):
 *   - Match documents (berth snapshots only - needed for rating history)
 *   - Ratings (they feed the trust score)
 *   - The user profile itself
 *
 * Runs once at server start and then every 6 hours; also available as
 * `npm run purge` for a manual run.
 */
'use strict';

const { Journey, SwapRequest, Match, Message, Group } = require('../models');
const { daysFromToday } = require('../utils/date');

const RETENTION_DAYS = Number(process.env.RETENTION_DAYS || 2);
const SIX_HOURS = 6 * 60 * 60 * 1000;

async function purgeExpiredJourneys() {
  const cutoff = daysFromToday(-RETENTION_DAYS);

  const expired = await Journey.find({ journeyDate: { $lt: cutoff } }).select('_id');
  const journeyIds = expired.map((j) => j._id);
  if (!journeyIds.length) return { journeys: 0, requests: 0, messages: 0 };

  // Matches that involved any expired journey -> delete their chat history.
  const matches = await Match.find({ 'participants.journey': { $in: journeyIds } }).select('_id status');
  const matchIds = matches.map((m) => m._id);

  // A proposed/accepted match on a past train can never happen any more.
  await Match.updateMany({ _id: { $in: matchIds }, status: { $in: ['proposed', 'accepted'] } }, { $set: { status: 'declined' } });

  const [requests, messages] = await Promise.all([
    SwapRequest.deleteMany({ journey: { $in: journeyIds } }),
    Message.deleteMany({ match: { $in: matchIds } }),
  ]);
  await Group.updateMany({}, { $pull: { journeys: { $in: journeyIds } } });
  await Group.deleteMany({ journeys: { $size: 0 } });
  const journeys = await Journey.deleteMany({ _id: { $in: journeyIds } });

  return { journeys: journeys.deletedCount, requests: requests.deletedCount, messages: messages.deletedCount };
}

/** Start the periodic job; returns the timer so callers can clear it. */
function scheduleRetention(log = console) {
  const run = () =>
    purgeExpiredJourneys()
      .then((r) => r.journeys && log.log(`[retention] purged ${r.journeys} journeys, ${r.requests} requests, ${r.messages} messages`))
      .catch((err) => log.error('[retention] failed:', err.message));

  run();
  const timer = setInterval(run, SIX_HOURS);
  timer.unref(); // never keeps the process alive on its own
  return timer;
}

module.exports = { purgeExpiredJourneys, scheduleRetention, RETENTION_DAYS };
