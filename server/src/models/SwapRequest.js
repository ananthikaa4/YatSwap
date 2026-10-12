/**
 * SwapRequest - "I have this berth, I would like one of these instead."
 *
 * One journey can have at most one *open* request at a time (enforced by a
 * partial unique index below), which keeps the matching graph unambiguous.
 */
'use strict';

const mongoose = require('mongoose');
const { BERTH_TYPES, REQUEST_STATUSES } = require('../utils/constants');

const swapRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Indexed by the partial unique index declared below.
    journey: { type: mongoose.Schema.Types.ObjectId, ref: 'Journey', required: true },

    // Denormalised from the journey so the matching engine can query without
    // a join. Kept in sync by the controller when a request is created.
    trainNo: { type: String, required: true, match: [/^\d{5}$/, 'Train number must be 5 digits'] },
    journeyDate: { type: Date, required: true },

    /** Berth types the passenger would accept. At least one is required. */
    wantedBerthTypes: {
      type: [{ type: String, enum: BERTH_TYPES }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 8,
        message: 'Choose between 1 and 8 wanted berth types',
      },
    },
    /** Optional coach whitelist, e.g. ["S4","S5"] to sit near family. */
    wantedCoaches: {
      type: [{ type: String, uppercase: true, trim: true, match: /^[A-Z]{1,2}\d{1,2}$/ }],
      default: [],
    },

    // --- matching constraints ---------------------------------------------
    /** Only swap inside my own coach (no walking between coaches). */
    sameCoachOnly: { type: Boolean, default: false },
    /** Only match me with women (women safety mode). */
    womenOnly: { type: Boolean, default: false },
    /** Allow the engine to put me in a 3+ person chain swap. */
    allowChain: { type: Boolean, default: true },

    reason: { type: String, trim: true, maxlength: [200, 'Reason cannot exceed 200 characters'] },
    /** Optional link to a travel group, used by the regroup planner. */
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },

    status: { type: String, enum: REQUEST_STATUSES, default: 'open', index: true },
    /** The match this request is currently committed to (if any). */
    activeMatch: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/** Matching always filters on train + date + status. */
swapRequestSchema.index({ trainNo: 1, journeyDate: 1, status: 1 });

/** A journey may only have ONE open request at a time. */
swapRequestSchema.index(
  { journey: 1 },
  { name: 'one_open_request_per_journey', unique: true, partialFilterExpression: { status: 'open' } }
);

swapRequestSchema.virtual('isOpen').get(function isOpen() {
  return this.status === 'open';
});

module.exports = mongoose.model('SwapRequest', swapRequestSchema);
