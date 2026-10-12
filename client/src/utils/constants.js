/**
 * Client copy of the domain vocabulary. Values mirror
 * server/src/utils/constants.js; labels are UI-only.
 */

// Travel classes and berth labels live with the coach-layout model.
export { CLASS_OPTIONS as TRAVEL_CLASSES, TYPE_LABELS as BERTH_LABELS } from '../lib/coachLayouts/labels.js';

export const BOOKING_STATUSES = [
  { value: 'CNF', label: 'Confirmed (CNF)' },
  { value: 'RAC', label: 'RAC' },
  { value: 'WL', label: 'Waitlisted (WL)' },
];

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'ta', label: 'தமிழ் (Tamil)' },
  { value: 'te', label: 'తెలుగు (Telugu)' },
  { value: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { value: 'ml', label: 'മലയാളം (Malayalam)' },
  { value: 'bn', label: 'বাংলা (Bengali)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
  { value: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { value: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { value: 'or', label: 'ଓଡ଼ିଆ (Odia)' },
];

export const GENDERS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

export const PRIORITY_CATEGORIES = [
  { value: 'none', label: 'None' },
  { value: 'senior', label: 'Senior citizen' },
  { value: 'pregnant', label: 'Pregnant' },
  { value: 'disabled', label: 'Person with disability' },
];

export const REQUEST_STATUS_LABELS = {
  open: 'Looking for a match',
  matched: 'Match proposed',
  completed: 'Swap completed',
  cancelled: 'Cancelled',
};

export const BADGE_LABELS = {
  new: 'New Yatri',
  trusted: 'Trusted',
  super: 'Super Yatri',
};

export const LANDING_URL = import.meta.env.VITE_LANDING_URL || 'http://localhost:5000';
