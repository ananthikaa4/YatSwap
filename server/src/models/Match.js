/**
 * Match - a proposed berth exchange between 2..4 passengers.
 *
 * `participants` is an ordered ring: participant[i] gives their berth to
 * participant[i-1] and receives participant[i+1]'s berth. For a direct swap
 * the ring has length 2, which degenerates to the familiar A<->B exchange.
 */
'use strict';

const mongoose = require('mongoose');
const { MATCH_TYPES, MATCH_STATUSES, TRAVEL_CLASSES, BERTH_TYPES } = require('../utils/constants');

/** Snapshot of a berth at the time the match was proposed. */
const berthSnapshotSchema = new mongoose.Schema(
  {
    coach: { type: String, required: true },
    berthNo: { type: Number, required: true },
    berthType: { type: String, required: true, enum: BERTH_TYPES },
  },
  { _id: false }
);

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'SwapRequest', required: true },
    journey: { type: mongoose.Schema.Types.ObjectId, ref: 'Journey', required: true },
    /** What this passenger hands over. */
    givesBerth: { type: berthSnapshotSchema, required: true },
    /** What this passenger receives. */
    getsBerth: { type: berthSnapshotSchema, required: true },
    /** Per-participant consent. A match is only valid when all are true. */
    accepted: { type: Boolean, default: false },
    acceptedAt: { type: Date, default: null },
    /** QR payload each passenger shows on board for the on-train confirmation. */
    confirmCode: { type: String, default: '' },
    confirmedOnBoard: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    type: { type: String, enum: MATCH_TYPES, required: true },
    trainNo: { type: String, required: true, match: [/^\d{5}$/, 'Train number must be 5 digits'] },
    journeyDate: { type: Date, required: true },
    travelClass: { type: String, enum: TRAVEL_CLASSES, required: true },

    participants: {
      type: [participantSchema],
      validate: {
        validator: (arr) => arr.length >= 2 && arr.length <= 4,
        message: 'A match needs between 2 and 4 participants',
      },
    },

    status: { type: String, enum: MATCH_STATUSES, default: 'proposed', index: true },

    /** 0-100 engine score; higher means a better swap for everyone. */
    score: { type: Number, default: 0, min: 0, max: 100 },
    /** Short human sentence shown on the MatchCard ("Direct swap: UB -> LB"). */
    summary: { type: String, trim: true, maxlength: 240 },
    /** True when the swap hands a lower berth to a priority passenger. */
    servesPriority: { type: Boolean, default: false },
    /** At least one participant asked for women-only matching (all are women). */
    womenOnly: { type: Boolean, default: false },

    completedAt: { type: Date, default: null },
    declinedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

matchSchema.index({ trainNo: 1, journeyDate: 1, status: 1 });
matchSchema.index({ 'participants.user': 1, status: 1 });

/** Every participant has pressed Accept. */
matchSchema.virtual('allAccepted').get(function allAccepted() {
  // `participants` is absent when a query selects only some fields
  // (e.g. populate('activeMatch', 'type status')), so guard against it.
  const list = this.participants || [];
  return list.length > 0 && list.every((p) => p.accepted);
});

/** Chat and rating only open once the swap is agreed. */
matchSchema.virtual('chatOpen').get(function chatOpen() {
  return this.status === 'accepted' || this.status === 'completed';
});

/** Does this user take part in the match? Used by the 403 ownership guard. */
matchSchema.methods.hasParticipant = function hasParticipant(userId) {
  return this.participants.some((p) => String(p.user?._id || p.user) === String(userId));
};

module.exports = mongoose.model('Match', matchSchema);
