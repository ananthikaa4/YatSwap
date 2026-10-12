/**
 * Date helpers.
 *
 * Matching compares "same train, same date". To make equality reliable we
 * always store journeyDate as UTC midnight of the calendar day, regardless
 * of the time zone the browser or provider sent.
 */
'use strict';

/** Normalise anything date-like to UTC midnight of that calendar day. */
function toDateOnly(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  // "2026-10-05" strings parse as UTC already; full ISO strings may not.
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** UTC midnight `offset` days from today (local calendar day). */
function daysFromToday(offset = 0) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

/** [start, end) range covering one calendar day - used in queries. */
function dayRange(value) {
  const start = toDateOnly(value);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

/** "YYYY-MM-DD" */
const isoDay = (value) => toDateOnly(value).toISOString().slice(0, 10);

module.exports = { toDateOnly, daysFromToday, dayRange, isoDay };
