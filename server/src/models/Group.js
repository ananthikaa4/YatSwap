/**
 * Group - a family or set of friends travelling on the same train.
 * The regroup planner works out the fewest swaps that bring them together.
 */
'use strict';

const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      minlength: [2, 'Group name must be at least 2 characters'],
      maxlength: [50, 'Group name cannot exceed 50 characters'],
    },
    /** Journeys of all members (the owner adds their family's tickets). */
    journeys: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Journey' }],
    trainNo: { type: String, match: [/^\d{5}$/, 'Train number must be 5 digits'] },
    journeyDate: { type: Date },
    /** Coach the group is trying to gather in; chosen by the planner. */
    targetCoach: { type: String, uppercase: true, trim: true, default: '' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

groupSchema.virtual('memberCount').get(function memberCount() {
  return this.journeys?.length || 0;
});

module.exports = mongoose.model('Group', groupSchema);
