/**
 * YatriBot controller.
 *
 *   POST /api/bot/chat    { messages: [{ role, content }] }  -> { reply, suggestion, usage, source }
 *   GET  /api/bot/usage   -> { used, limit, remaining }
 *
 * Quota: BOT_DAILY_LIMIT (default 30) messages per user per day, stored in
 * the BotUsage collection. A per-minute rate limiter also guards the route.
 */
'use strict';

const env = require('../config/env');
const { BotUsage, Journey } = require('../models');
const { askYatriBot } = require('../services/yatriBot');
const { daysFromToday } = require('../utils/date');
const { ok } = require('../utils/respond');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const today = () => new Date().toISOString().slice(0, 10);

async function usageFor(userId) {
  const doc = await BotUsage.findOne({ user: userId, date: today() });
  const used = doc?.count || 0;
  return { used, limit: env.groq.dailyLimit, remaining: Math.max(0, env.groq.dailyLimit - used) };
}

/** GET /api/bot/usage */
const getUsage = asyncHandler(async (req, res) => {
  ok(res, await usageFor(req.user._id));
});

/** POST /api/bot/chat */
const chat = asyncHandler(async (req, res) => {
  const before = await usageFor(req.user._id);
  if (before.remaining <= 0) {
    throw new ApiError(429, `You have used all ${before.limit} YatriBot messages for today. Please come back tomorrow.`);
  }

  // Count the message first (atomic $inc) so parallel requests can't exceed the quota.
  const bumped = await BotUsage.bumpToday(req.user._id);
  if (bumped.count > env.groq.dailyLimit) {
    await BotUsage.updateOne({ _id: bumped._id }, { $inc: { count: -1 } });
    throw new ApiError(429, `You have used all ${env.groq.dailyLimit} YatriBot messages for today.`);
  }

  const journeys = await Journey.find({ user: req.user._id, journeyDate: { $gte: daysFromToday(0) } })
    .sort({ journeyDate: 1 })
    .limit(5);

  const result = await askYatriBot(req.user, req.body.messages, journeys);

  ok(res, {
    ...result,
    usage: { used: bumped.count, limit: env.groq.dailyLimit, remaining: Math.max(0, env.groq.dailyLimit - bumped.count) },
  });
});

module.exports = { chat, getUsage };
