/**
 * Domain vocabulary shared by models, validators and the matching engine.
 * Keeping the enums here means a schema and its validator can never drift.
 */
'use strict';

/** Travel classes supported by YatSwap. */
const TRAVEL_CLASSES = ['SL', '3A', '2A', '1A', 'CC', '2S', 'EC', '3E'];

/**
 * Berth / seat types.
 *  LB lower, MB middle, UB upper,
 *  SL side lower, SU side upper,
 *  WS window seat, MS middle seat, AS aisle seat.
 */
const BERTH_TYPES = ['LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'MS', 'AS'];

/** Berth types that count as "lower" for priority assist. */
const LOWER_BERTH_TYPES = ['LB', 'SL'];

const BOOKING_STATUSES = ['CNF', 'RAC', 'WL'];

/** Indian languages the UI + YatriBot support. */
const LANGUAGES = ['en', 'hi', 'ta', 'te', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'or'];

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  or: 'Odia',
};

const GENDERS = ['male', 'female', 'other'];

/** Who gets first claim on a lower berth. */
const PRIORITY_CATEGORIES = ['none', 'senior', 'pregnant', 'disabled'];

const BADGES = ['new', 'trusted', 'super'];

const REQUEST_STATUSES = ['open', 'matched', 'completed', 'cancelled'];
const MATCH_TYPES = ['direct', 'chain', 'regroup'];
const MATCH_STATUSES = ['proposed', 'accepted', 'completed', 'declined'];

/** Rating tags - deliberately a closed list so they can be counted. */
const RATING_TAGS = [
  'polite',
  'on-time',
  'helpful',
  'clean',
  'good-samaritan',
  'no-show',
  'rude',
];

const REPORT_REASONS = [
  'no-show',
  'asked-for-money',
  'abusive-language',
  'fake-ticket',
  'harassment',
  'other',
];

const REPORT_STATUSES = ['open', 'upheld', 'rejected'];

module.exports = {
  TRAVEL_CLASSES,
  BERTH_TYPES,
  LOWER_BERTH_TYPES,
  BOOKING_STATUSES,
  LANGUAGES,
  LANGUAGE_NAMES,
  GENDERS,
  PRIORITY_CATEGORIES,
  BADGES,
  REQUEST_STATUSES,
  MATCH_TYPES,
  MATCH_STATUSES,
  RATING_TAGS,
  REPORT_REASONS,
  REPORT_STATUSES,
};
