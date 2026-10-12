/**
 * User
 *
 * Authentication lives in Supabase; this document is the *application*
 * profile and is linked to the Supabase account by `supabaseId`.
 * Passwords are therefore never stored here.
 */
'use strict';

const mongoose = require('mongoose');
const { maskName } = require('../utils/privacy');
const {
  LANGUAGES,
  GENDERS,
  PRIORITY_CATEGORIES,
  BADGES,
} = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    // --- identity ----------------------------------------------------------
    supabaseId: {
      type: String,
      required: [true, 'supabaseId is required'],
      unique: true,
      index: true,
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^[\w.+-]+@[\w-]+\.[\w.]{2,}$/, 'Please provide a valid email'],
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Display name must be at least 2 characters'],
      maxlength: [60, 'Display name cannot exceed 60 characters'],
    },
    /** Auto-derived from displayName - this is what other passengers see. */
    maskedName: { type: String, trim: true },
    phoneLast4: {
      type: String,
      trim: true,
      match: [/^\d{4}$/, 'Only the last 4 digits of the phone number are stored'],
    },

    // --- preferences -------------------------------------------------------
    gender: { type: String, enum: { values: GENDERS, message: '{VALUE} is not a valid gender' } },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    priorityCategory: { type: String, enum: PRIORITY_CATEGORIES, default: 'none' },
    /** When on, this user is only matched with other women. */
    womenSafetyMode: { type: Boolean, default: false },

    // --- reputation --------------------------------------------------------
    trustScore: { type: Number, default: 50, min: 0, max: 100 },
    badge: { type: String, enum: BADGES, default: 'new' },
    yatriPoints: { type: Number, default: 0, min: 0 },
    completedSwaps: { type: Number, default: 0, min: 0 },
    ratingCount: { type: Number, default: 0, min: 0 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    /** Awarded for giving a lower berth to a priority passenger. */
    goodSamaritanCount: { type: Number, default: 0, min: 0 },

    // --- media (Supabase Storage public URL) -------------------------------
    avatarUrl: { type: String, trim: true, default: '' },

    isVerified: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

/** Virtual: convenient flag for the UI to show the "priority" chip. */
userSchema.virtual('needsLowerBerth').get(function needsLowerBerth() {
  return this.priorityCategory !== 'none';
});

/**
 * Keep maskedName and badge in sync automatically so no controller can
 * forget to do it.
 */
userSchema.pre('save', function syncDerivedFields(next) {
  if (this.isModified('displayName') || !this.maskedName) {
    this.maskedName = maskName(this.displayName);
  }
  if (this.isModified('trustScore') || this.isNew) {
    this.badge = userSchema.statics.badgeFor(this.trustScore);
  }
  next();
});

/** Map a trust score to a badge tier. */
userSchema.statics.badgeFor = function badgeFor(score) {
  if (score >= 85) return 'super';
  if (score >= 60) return 'trusted';
  return 'new';
};

/** Fields that are safe to show to *other* passengers. */
userSchema.methods.toPublicProfile = function toPublicProfile() {
  return {
    id: this._id,
    maskedName: this.maskedName || maskName(this.displayName),
    avatarUrl: this.avatarUrl,
    gender: this.gender,
    language: this.language,
    priorityCategory: this.priorityCategory,
    trustScore: this.trustScore,
    badge: this.badge,
    completedSwaps: this.completedSwaps,
    ratingAverage: this.ratingAverage,
    ratingCount: this.ratingCount,
  };
};

module.exports = mongoose.model('User', userSchema);
