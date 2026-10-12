/**
 * Message - one chat line inside a match.
 *
 * The chat is *masked*: the UI only ever shows `maskedName`, never the real
 * name, email or phone number of the other passenger.
 */
'use strict';

const mongoose = require('mongoose');
const { LANGUAGES } = require('../utils/constants');

const messageSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    text: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [500, 'Message cannot exceed 500 characters'],
    },
    /** Language the sender typed in - lets the client offer translation. */
    language: { type: String, enum: LANGUAGES, default: 'en' },

    /** Cached machine translations, keyed by language code ("hi" -> "..."). */
    translations: { type: Map, of: String, default: {} },

    /** System notices ("Swap accepted", "Remember to inform the TTE"). */
    isSystem: { type: Boolean, default: false },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/** Chat is always fetched as "this match, oldest first". */
messageSchema.index({ match: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
