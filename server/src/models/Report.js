/**
 * Report - safety complaint about another passenger.
 * An *upheld* report costs the reported user 15 trust points.
 */
'use strict';

const mongoose = require('mongoose');
const { REPORT_REASONS, REPORT_STATUSES } = require('../utils/constants');

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reported: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },

    reason: { type: String, enum: REPORT_REASONS, required: [true, 'Reason is required'] },
    details: { type: String, trim: true, maxlength: [500, 'Details cannot exceed 500 characters'] },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/** A user cannot spam the same report twice for one match. */
reportSchema.index({ reporter: 1, reported: 1, match: 1 }, { unique: true });

module.exports = mongoose.model('Report', reportSchema);
