/**
 * Rating - feedback one passenger leaves for another after a completed swap.
 * Ratings are the main input to the trust score.
 */
'use strict';

const mongoose = require('mongoose');
const { RATING_TAGS } = require('../utils/constants');

const ratingSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [1, 'Score must be between 1 and 5'],
      max: [5, 'Score must be between 1 and 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Score must be a whole number',
      },
    },
    tags: {
      type: [{ type: String, enum: RATING_TAGS }],
      default: [],
      validate: { validator: (a) => a.length <= 4, message: 'Pick at most 4 tags' },
    },
    comment: { type: String, trim: true, maxlength: [300, 'Comment cannot exceed 300 characters'] },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/** One rating per rater, per ratee, per match - prevents score farming. */
ratingSchema.index({ match: 1, fromUser: 1, toUser: 1 }, { unique: true });

module.exports = mongoose.model('Rating', ratingSchema);
