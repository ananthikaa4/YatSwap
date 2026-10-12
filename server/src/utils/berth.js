/**
 * Indian Railways coach geometry.
 *
 * Every supported class is described as an explicit list of sections
 * (bays, cabins/coupes or seat rows), each listing its berth types in
 * berth-number order. Berth n's type and section are looked up from these
 * tables, so irregular coaches (2A's partial last bay, CC's 4-seat end rows,
 * 1A's mix of cabins and coupes) are exact. We use the tables to
 *  - validate what the user (or the PNR provider) tells us,
 *  - work out which berths sit in the same bay when regrouping a family.
 * The client's coach-layout model (client/src/lib/coachLayouts) mirrors
 * these tables and a test enforces that both agree for every berth.
 */
'use strict';

const { LOWER_BERTH_TYPES } = require('./constants');

/** `count` copies of a section pattern. */
const repeat = (pattern, count) => Array.from({ length: count }, () => [...pattern]);

/** One section of `size` berths alternating LB, UB (1A cabins / coupes). */
const lowerUpper = (size) => Array.from({ length: size }, (_, i) => (i % 2 === 0 ? 'LB' : 'UB'));

const SL8 = ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'];

/**
 * Layout of every supported class.
 *  size      - berths per coach (default variant, see the client configs)
 *  coachCode - prefix used for coach names (S1, B2, A1 ...)
 *  sections  - berth types of each bay / cabin / seat row, in berth-number order
 */
const CLASS_LAYOUT = {
  // Sleeper (ICF 72): 9 bays of 6 main + 2 side
  SL: { size: 72, coachCode: 'S', sections: repeat(SL8, 9) },
  // AC 3-tier (ICF 64): same bays as sleeper, 8 of them
  '3A': { size: 64, coachCode: 'B', sections: repeat(SL8, 8) },
  // AC 3-tier economy (LHB 83): 10 sleeper bays + a partial bay of 3, no side berths
  '3E': { size: 83, coachCode: 'M', sections: [...repeat(SL8, 10), ['LB', 'MB', 'UB']] },
  // AC 2-tier (ICF 46): 7 bays of 4 main + 2 side, then 43 LB, 44 UB, 45 SL, 46 SU
  '2A': {
    size: 46,
    coachCode: 'A',
    sections: [...repeat(['LB', 'UB', 'LB', 'UB', 'SL', 'SU'], 7), ['LB', 'UB', 'SL', 'SU']],
  },
  // First AC (LHB 24): cabins (4) and coupes (2) in the order A..H
  '1A': { size: 24, coachCode: 'H', sections: [4, 2, 4, 2, 2, 4, 2, 4].map(lowerUpper) },
  // AC chair car (LHB 78): 3 + aisle + 2, with 4-seat first and last rows
  CC: {
    size: 78,
    coachCode: 'C',
    sections: [
      ['WS', 'MS', 'AS', 'WS'],
      ...repeat(['WS', 'MS', 'AS', 'AS', 'WS'], 14),
      ['WS', 'MS', 'AS', 'WS'],
    ],
  },
  // AC executive chair car (LHB 56): 2 + aisle + 2
  EC: { size: 56, coachCode: 'E', sections: repeat(['WS', 'AS', 'AS', 'WS'], 14) },
  // Second sitting (ICF 108): 3 + aisle + 3
  '2S': { size: 108, coachCode: 'D', sections: repeat(['WS', 'MS', 'AS', 'AS', 'MS', 'WS'], 18) },
};

/**
 * Flattened lookups, built once at load:
 *  TYPE_BY_NO[cls][n - 1]    berth type of berth n
 *  SECTION_BY_NO[cls][n - 1] 1-based section index of berth n
 */
const TYPE_BY_NO = {};
const SECTION_BY_NO = {};
for (const [cls, layout] of Object.entries(CLASS_LAYOUT)) {
  TYPE_BY_NO[cls] = [];
  SECTION_BY_NO[cls] = [];
  layout.sections.forEach((types, i) => {
    for (const type of types) {
      TYPE_BY_NO[cls].push(type);
      SECTION_BY_NO[cls].push(i + 1);
    }
  });
  if (TYPE_BY_NO[cls].length !== layout.size) {
    // Programming error in the tables above - fail at startup.
    throw new Error(`berth.js: ${cls} sections hold ${TYPE_BY_NO[cls].length} berths, expected ${layout.size}`);
  }
}

/** Human labels used in tooltips and legends. */
const BERTH_LABELS = {
  LB: 'Lower',
  MB: 'Middle',
  UB: 'Upper',
  SL: 'Side Lower',
  SU: 'Side Upper',
  WS: 'Window Seat',
  MS: 'Middle Seat',
  AS: 'Aisle Seat',
};

const classKey = (travelClass) => (CLASS_LAYOUT[travelClass] ? travelClass : 'SL');
const getLayout = (travelClass) => CLASS_LAYOUT[classKey(travelClass)];

/** Valid 1-based berth number for the class, or null. */
function validBerthNo(travelClass, berthNo) {
  const n = Number(berthNo);
  return Number.isInteger(n) && n >= 1 && n <= getLayout(travelClass).size ? n : null;
}

/**
 * Derive the berth type from a berth number.
 * Never throws: an invalid number gets the class's first type and the
 * Journey model's range validator rejects the berth.
 * @param {string} travelClass SL | 3A | 2A | 1A | CC | 2S | EC | 3E
 * @param {number} berthNo 1-based berth number
 * @returns {string} one of BERTH_TYPES
 */
function berthTypeFor(travelClass, berthNo) {
  const n = validBerthNo(travelClass, berthNo);
  if (n === null) return getLayout(travelClass).sections[0][0];
  return TYPE_BY_NO[classKey(travelClass)][n - 1];
}

/**
 * Which bay (or cabin / seat row) a berth belongs to. 1-based, or null for
 * a berth that does not exist in the class.
 * Used by the family-regroup planner: members in the same bay are "together".
 */
function bayOf(travelClass, berthNo) {
  const n = validBerthNo(travelClass, berthNo);
  if (n === null) return null;
  return SECTION_BY_NO[classKey(travelClass)][n - 1];
}

/** Largest section of a class (8 for SL/3A, 6 for 2A/2S, 5 for CC ...). */
const baySize = (travelClass) => Math.max(...getLayout(travelClass).sections.map((s) => s.length));

/** Typical berth count of a coach - used for validation and seed data. */
const coachSize = (travelClass) => getLayout(travelClass).size;

/** Is this berth type a lower berth (what seniors / pregnant users need)? */
const isLowerBerth = (berthType) => LOWER_BERTH_TYPES.includes(berthType);

/**
 * Build the full berth list of a coach.
 * @returns {Array<{berthNo:number, berthType:string, bay:number}>}
 */
function buildCoachMap(travelClass) {
  const size = coachSize(travelClass);
  const berths = [];
  for (let n = 1; n <= size; n += 1) {
    berths.push({
      berthNo: n,
      berthType: berthTypeFor(travelClass, n),
      bay: bayOf(travelClass, n),
    });
  }
  return berths;
}

/** Distinct berth types that exist in a class, e.g. 2A -> ['LB','UB','SL','SU']. */
const berthTypesForClass = (travelClass) => [...new Set(TYPE_BY_NO[classKey(travelClass)])];

/** Valid coach names for a class, e.g. SL -> ['S1'...'S11']. */
function coachNamesFor(travelClass, count) {
  const { coachCode } = getLayout(travelClass);
  const total = count || (travelClass === 'SL' ? 11 : travelClass === '3A' ? 4 : 2);
  return Array.from({ length: total }, (_, i) => `${coachCode}${i + 1}`);
}

module.exports = {
  CLASS_LAYOUT,
  BERTH_LABELS,
  berthTypeFor,
  bayOf,
  baySize,
  coachSize,
  isLowerBerth,
  buildCoachMap,
  coachNamesFor,
  berthTypesForClass,
};
