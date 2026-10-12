/**
 * Journey - one confirmed ticket belonging to one user.
 *
 * Privacy: the raw PNR is NEVER stored. We keep
 *   pnrHash  - sha256(pnr), used to detect duplicates, and
 *   pnrLast4 - the last 4 digits so the user can recognise their own ticket.
 */
'use strict';

const mongoose = require('mongoose');
const {
  TRAVEL_CLASSES,
  BERTH_TYPES,
  BOOKING_STATUSES,
} = require('../utils/constants');
const { berthTypeFor, bayOf, isLowerBerth, coachSize } = require('../utils/berth');
const { daysFromToday } = require('../utils/date');

const journeySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // --- ticket identity ---------------------------------------------------
    pnrHash: { type: String, required: true },
    pnrLast4: { type: String, match: [/^\d{4}$/, 'pnrLast4 must be 4 digits'] },
    /** Which passenger on the PNR this journey is (a PNR can hold up to 6). */
    passengerIndex: { type: Number, default: 0, min: 0, max: 5 },
    source: { type: String, enum: ['pnr', 'manual'], default: 'manual' },

    // --- train -------------------------------------------------------------
    trainNo: {
      type: String,
      required: [true, 'Train number is required'],
      match: [/^\d{5}$/, 'Train number must be exactly 5 digits'],
      index: true,
    },
    trainName: {
      type: String,
      required: [true, 'Train name is required'],
      trim: true,
      maxlength: 80,
    },
    journeyDate: { type: Date, required: [true, 'Journey date is required'], index: true },

    // --- accommodation -----------------------------------------------------
    travelClass: {
      type: String,
      required: true,
      enum: { values: TRAVEL_CLASSES, message: '{VALUE} is not a supported class' },
    },
    coach: {
      type: String,
      required: [true, 'Coach is required'],
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{1,2}\d{1,2}$/, 'Coach must look like S4, B1 or A2'],
    },
    berthNo: {
      type: Number,
      required: [true, 'Berth number is required'],
      min: [1, 'Berth number must be at least 1'],
      validate: {
        // Custom validator: the berth must actually exist in that class.
        validator(value) {
          return value <= coachSize(this.travelClass);
        },
        message: (props) => `Berth ${props.value} does not exist in this class of coach`,
      },
    },
    berthType: { type: String, required: true, enum: BERTH_TYPES },

    // --- route -------------------------------------------------------------
    fromStn: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2,5}$/, 'Station code must be 2-5 letters'],
    },
    toStn: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2,5}$/, 'Station code must be 2-5 letters'],
    },
    departureTime: { type: String, match: [/^\d{2}:\d{2}$/, 'Use HH:MM'] },

    bookingStatus: { type: String, enum: BOOKING_STATUSES, default: 'CNF' },
    passengerName: { type: String, trim: true, maxlength: 60 },

    /** Optional ticket screenshot in Supabase Storage (proof of booking). */
    ticketImageUrl: { type: String, trim: true, default: '' },

    /** Journey data is purged after travel - see services/retention.js */
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/**
 * The single most important index in the app: every match search is
 * "same train, same date".
 */
journeySchema.index({ trainNo: 1, journeyDate: 1 });
/**
 * One passenger seat can be registered exactly once across ALL accounts.
 * This stops a second person "claiming" somebody else's berth.
 */
journeySchema.index({ pnrHash: 1, passengerIndex: 1 }, { unique: true, name: 'one_account_per_seat' });

/** Virtual: which bay the berth sits in (used by family regroup). */
journeySchema.virtual('bay').get(function bay() {
  return bayOf(this.travelClass, this.berthNo);
});

/** Virtual: "S4/23 (UB)" - a compact label reused all over the UI. */
journeySchema.virtual('berthLabel').get(function berthLabel() {
  return `${this.coach}/${this.berthNo} (${this.berthType})`;
});

journeySchema.virtual('isLower').get(function isLower() {
  return isLowerBerth(this.berthType);
});

/** Has the train already left (calendar day before today)? */
journeySchema.virtual('isPast').get(function isPast() {
  return this.journeyDate < daysFromToday(0);
});

/** Only confirmed, upcoming tickets may take part in a swap. */
journeySchema.virtual('eligibleForSwap').get(function eligibleForSwap() {
  return this.bookingStatus === 'CNF' && !this.isPast;
});

/** Keep berthType consistent with berthNo even if a client sends a wrong one. */
journeySchema.pre('validate', function deriveBerthType(next) {
  if (this.travelClass && this.berthNo) {
    const derived = berthTypeFor(this.travelClass, this.berthNo);
    if (!this.berthType) this.berthType = derived;
  }
  next();
});

module.exports = mongoose.model('Journey', journeySchema);
