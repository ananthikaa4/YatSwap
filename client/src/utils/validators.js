/**
 * Client-side form validation.
 *
 * Each validator takes the form state object and returns an `errors`
 * object ({ field: message }). An empty object means the form is valid.
 * The server repeats every check - this layer exists for instant feedback.
 */
import { coachSize } from './berth';

export const EMAIL_REGEX = /^[\w.+-]+@[\w-]+\.[\w.]{2,}$/;
export const PNR_REGEX = /^\d{10}$/;
const TRAIN_REGEX = /^\d{5}$/;
const COACH_REGEX = /^[A-Za-z]{1,2}\d{1,2}$/;
const STATION_REGEX = /^[A-Za-z]{2,5}$/;

export const isEmpty = (errors) => Object.keys(errors).length === 0;

export function validateLogin({ email, password }, { passwordRequired = true, context = 'login' } = {}) {
  const e = {};
  const trimmed = (email || '').trim();
  if (!trimmed) {
    e.email = 'Enter your email address';
  } else if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    e.email =
      context === 'register'
        ? 'Enter a valid email address, for example you@example.com.'
        : 'Enter the email address you registered with. YatSwap accounts sign in with email only.';
  }
  if (passwordRequired && !password) e.password = 'Password is required';
  return e;
}

export function validateRegister(form, { passwordRequired = true } = {}) {
  const e = validateLogin(form, { passwordRequired, context: 'register' });
  if (!form.displayName.trim()) e.displayName = 'Your name is required';
  else if (form.displayName.trim().length < 2) e.displayName = 'Name must be at least 2 characters';
  else if (form.displayName.trim().length > 60) e.displayName = 'Name cannot exceed 60 characters';

  if (passwordRequired) {
    if (form.password.length < 8) e.password = 'Use at least 8 characters';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      e.password = 'Use letters and at least one number';
    }
    if (form.confirmPassword !== form.password) e.confirmPassword = 'Passwords do not match';
  }
  if (!form.acceptRules) e.acceptRules = 'Please accept the ground rules to continue';
  return e;
}

export function validatePnr(pnr) {
  if (!pnr.trim()) return 'Enter your PNR';
  if (!PNR_REGEX.test(pnr.trim())) return 'PNR must be exactly 10 digits';
  return '';
}

export function validateManualJourney(f, today) {
  const e = {};
  if (!TRAIN_REGEX.test(f.trainNo.trim())) e.trainNo = 'Train number must be 5 digits';
  if (f.trainName.trim().length < 3) e.trainName = 'Enter the train name';
  if (!f.journeyDate) e.journeyDate = 'Choose the journey date';
  else if (f.journeyDate < today) e.journeyDate = 'Journey date cannot be in the past';
  if (!f.travelClass) e.travelClass = 'Choose a class';
  if (!COACH_REGEX.test(f.coach.trim())) e.coach = 'Coach looks like S4, B1 or A2';

  const n = Number(f.berthNo);
  if (!Number.isInteger(n) || n < 1) e.berthNo = 'Enter a berth number';
  else if (f.travelClass && n > coachSize(f.travelClass)) {
    e.berthNo = `A ${f.travelClass} coach has berths 1-${coachSize(f.travelClass)}`;
  }

  if (!STATION_REGEX.test(f.fromStn.trim())) e.fromStn = 'Station code, e.g. SBC';
  if (!STATION_REGEX.test(f.toStn.trim())) e.toStn = 'Station code, e.g. NDLS';
  if (!e.fromStn && !e.toStn && f.fromStn.trim().toUpperCase() === f.toStn.trim().toUpperCase()) {
    e.toStn = 'Destination must differ from origin';
  }
  return e;
}

export function validateJourneyEdit(f, travelClass) {
  const e = {};
  if (!COACH_REGEX.test(f.coach.trim())) e.coach = 'Coach looks like S4, B1 or A2';
  const n = Number(f.berthNo);
  if (!Number.isInteger(n) || n < 1) e.berthNo = 'Enter a berth number';
  else if (n > coachSize(travelClass)) e.berthNo = `A ${travelClass} coach has berths 1-${coachSize(travelClass)}`;
  return e;
}

/** Parse "S4, s5 B1" into ["S4","S5","B1"]. */
export const parseCoaches = (text) =>
  [...new Set(text.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean))];

export function validateRequest(f, journey) {
  const e = {};
  if (!f.journey) e.journey = 'Choose the journey you want to swap on';
  if (!f.wantedBerthTypes.length) e.wantedBerthTypes = 'Pick at least one berth type you would accept';

  const coaches = parseCoaches(f.wantedCoaches);
  const bad = coaches.find((c) => !COACH_REGEX.test(c));
  if (bad) e.wantedCoaches = `"${bad}" is not a valid coach (e.g. S4)`;
  else if (coaches.length > 12) e.wantedCoaches = 'List at most 12 coaches';

  if (journey && f.wantedBerthTypes.length === 1 && f.wantedBerthTypes[0] === journey.berthType) {
    const sameCoach = coaches.length === 0 || coaches.every((c) => c === journey.coach);
    if (sameCoach) e.wantedBerthTypes = `You already have a ${journey.berthType} berth in ${journey.coach}`;
  }

  if (f.reason.length > 200) e.reason = 'Keep the reason under 200 characters';
  return e;
}

export const validateSwapRequest = validateRequest;

export function validateProfile(f) {
  const e = {};
  const name = f.displayName.trim();
  if (name.length < 2) e.displayName = 'Name must be at least 2 characters';
  else if (name.length > 60) e.displayName = 'Name cannot exceed 60 characters';
  if (f.phoneLast4 && !/^\d{4}$/.test(f.phoneLast4)) e.phoneLast4 = 'Enter exactly 4 digits';
  if (f.womenSafetyMode && f.gender !== 'female') {
    e.womenSafetyMode = 'Women safety mode is available when gender is set to Female';
  }
  return e;
}
