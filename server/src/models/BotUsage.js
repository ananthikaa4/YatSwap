/**
 * BotUsage - one document per user per day, used to enforce the
 * 30 messages/day YatriBot quota without an external rate-limit store.
 */
'use strict';

const mongoose = require('mongoose');

const botUsageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    /** YYYY-MM-DD in server time - a string keeps the unique index trivial. */
    date: { type: String, required: true, match: [/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'] },
    count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

botUsageSchema.index({ user: 1, date: 1 }, { unique: true });

/**
 * Atomically increment today's counter and return the new document.
 * Using findOneAndUpdate with upsert avoids a read-then-write race.
 */
botUsageSchema.statics.bumpToday = function bumpToday(userId) {
  const date = new Date().toISOString().slice(0, 10);
  return this.findOneAndUpdate(
    { user: userId, date },
    { $inc: { count: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
};

module.exports = mongoose.model('BotUsage', botUsageSchema);
