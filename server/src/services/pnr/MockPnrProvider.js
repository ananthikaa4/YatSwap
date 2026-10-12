/**
 * MockPnrProvider - the default PNR source.
 *
 * Two kinds of PNR resolve here:
 *
 *  1. DEMO FIXTURES (1000000001 ... 1000000012)
 *     Hand-authored tickets that deliberately produce a direct swap, a
 *     3-person chain swap and a split family. The seed script builds its
 *     journeys from these same fixtures, so what the seeded database
 *     contains and what a live PNR lookup returns can never disagree.
 *
 *  2. ANY OTHER 10-DIGIT PNR
 *     Derived deterministically from the digits themselves, so the same PNR
 *     always returns the same ticket (important for a live demo) while still
 *     looking plausible.
 *
 * Dates are stored as "days from today" so seeded journeys never go stale.
 */
'use strict';

const PnrProvider = require('./PnrProvider');
const { TRAINS, SAMPLE_NAMES, findTrain } = require('./trainData');
const { berthTypeFor, coachSize, coachNamesFor } = require('../../utils/berth');
const { daysFromToday } = require('../../utils/date');

/**
 * The demo scenario. `dayOffset` is relative to today.
 *
 * Train 12627 (Karnataka Express, SL) carries the whole story. Berth types
 * follow the SL bay pattern LB MB UB LB MB UB SL SU:
 *
 *   DIRECT     S4/22 UB  <->  S4/20 LB          (pregnant user gets the LB)
 *   CHAIN      S5/30 UB  ->  S5/28 LB  ->  S5/29 MB  -> back to S5/30
 *   WOMEN-ONLY S6/14 UB  <->  S6/9  LB
 *   FAMILY     Nair family split over S6/12, S9/45 and S3/7;
 *              S6/13 wants S9 and S6/15 wants S3, so regrouping is possible.
 */
const FIXTURES = {
  // --- direct swap ---------------------------------------------------------
  1000000001: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S4', berthNo: 22, name: 'ANANYA SHARMA' },
  1000000002: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S4', berthNo: 20, name: 'RAJESH IYER' },

  // --- 3-person chain swap -------------------------------------------------
  1000000003: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S5', berthNo: 30, name: 'MEENA KUMARI' },
  1000000004: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S5', berthNo: 28, name: 'SURESH PATIL' },
  1000000005: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S5', berthNo: 29, name: 'FATIMA KHAN' },

  // --- split family (all three tickets owned by Lakshmi's account) ---------
  1000000006: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S6', berthNo: 12, name: 'LAKSHMI NAIR' },
  1000000007: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S9', berthNo: 45, name: 'RAVI NAIR' },
  1000000008: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S3', berthNo: 7, name: 'ANU NAIR' },

  // --- women-only match ----------------------------------------------------
  1000000009: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S6', berthNo: 14, name: 'DEBJANI BOSE' },
  1000000010: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S6', berthNo: 9, name: 'PRIYA DESAI' },

  // --- passengers in the family's bay who want to move elsewhere -----------
  1000000011: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S6', berthNo: 13, name: 'ARJUN REDDY' },
  1000000012: { trainNo: '12627', dayOffset: 2, travelClass: 'SL', coach: 'S6', berthNo: 15, name: 'HARPREET SINGH' },

  // --- a second train, to show multi-journey support -----------------------
  1000000013: { trainNo: '12951', dayOffset: 5, travelClass: '3A', coach: 'B2', berthNo: 14, name: 'ANANYA SHARMA' },
  1000000014: { trainNo: '12951', dayOffset: 5, travelClass: '3A', coach: 'B2', berthNo: 12, name: 'RAJESH IYER' },

  // --- non-confirmed tickets, to demo the eligibility check ----------------
  1000000015: { trainNo: '12623', dayOffset: 3, travelClass: '3A', coach: 'B1', berthNo: 5, name: 'VIKRAM JOSHI', status: 'RAC' },
  1000000016: { trainNo: '12623', dayOffset: 3, travelClass: '3A', coach: 'B1', berthNo: 6, name: 'VIKRAM JOSHI', status: 'WL' },
};

/** UTC-midnight date, `offset` days from today (see utils/date.js). */
const dateFromOffset = (offset) => daysFromToday(offset);

/** Tiny deterministic hash so a PNR always maps to the same ticket. */
function digitHash(pnr) {
  let h = 0;
  for (let i = 0; i < pnr.length; i += 1) {
    h = (h * 31 + (pnr.charCodeAt(i) - 48)) % 1000003;
  }
  return h;
}

class MockPnrProvider extends PnrProvider {
  get name() {
    return 'mock';
  }

  /** Expose the fixture table so the seed script can reuse it. */
  static get fixtures() {
    return FIXTURES;
  }

  /**
   * Resolve a PNR to a ticket.
   * @param {string} rawPnr
   * @returns {Promise<import('./PnrProvider').PnrResult>}
   */
  async fetchPnr(rawPnr) {
    const pnr = String(rawPnr || '').trim();
    if (!this.isValidPnr(pnr)) {
      const err = new Error('PNR must be exactly 10 digits');
      err.statusCode = 422;
      throw err;
    }

    const fixture = FIXTURES[pnr];
    const ticket = fixture ? this.#fromFixture(pnr, fixture) : this.#generate(pnr);

    // Simulate a little network latency so the UI's loading states are visible.
    await new Promise((resolve) => setTimeout(resolve, 120));
    return ticket;
  }

  /** Build a result from a hand-authored demo fixture. */
  #fromFixture(pnr, f) {
    const train = findTrain(f.trainNo);
    const journeyDate = dateFromOffset(f.dayOffset);
    const berthType = berthTypeFor(f.travelClass, f.berthNo);

    return {
      pnr,
      trainNo: f.trainNo,
      trainName: train.trainName,
      journeyDate: journeyDate.toISOString(),
      travelClass: f.travelClass,
      fromStn: f.fromStn || train.fromStn,
      toStn: f.toStn || train.toStn,
      departureTime: train.departureTime,
      bookingStatus: f.status || 'CNF',
      chartPrepared: f.dayOffset <= 1,
      passengers: [
        {
          name: f.name,
          coach: f.coach,
          berthNo: f.berthNo,
          berthType,
          status: f.status || 'CNF',
        },
      ],
      provider: 'mock-fixture',
    };
  }

  /** Derive a plausible ticket from the PNR digits alone. */
  #generate(pnr) {
    const h = digitHash(pnr);

    const train = TRAINS[h % TRAINS.length];
    const travelClass = train.classes[h % train.classes.length];
    const coaches = coachNamesFor(travelClass);
    const coach = coaches[h % coaches.length];
    const berthNo = (h % coachSize(travelClass)) + 1;
    const berthType = berthTypeFor(travelClass, berthNo);

    // Spread generated journeys over the next 10 days.
    const journeyDate = dateFromOffset((h % 10) + 1);

    // 1 in 10 generated PNRs is RAC, 1 in 20 is waitlisted - keeps the demo honest.
    let bookingStatus = 'CNF';
    if (h % 20 === 0) bookingStatus = 'WL';
    else if (h % 10 === 0) bookingStatus = 'RAC';

    return {
      pnr,
      trainNo: train.trainNo,
      trainName: train.trainName,
      journeyDate: journeyDate.toISOString(),
      travelClass,
      fromStn: train.fromStn,
      toStn: train.toStn,
      departureTime: train.departureTime,
      bookingStatus,
      chartPrepared: false,
      passengers: [
        {
          name: SAMPLE_NAMES[h % SAMPLE_NAMES.length],
          coach,
          berthNo,
          berthType,
          status: bookingStatus,
        },
      ],
      provider: 'mock-generated',
    };
  }
}

module.exports = MockPnrProvider;
module.exports.FIXTURES = FIXTURES;
module.exports.dateFromOffset = dateFromOffset;
