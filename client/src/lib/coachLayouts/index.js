/**
 * Coach layout model - public API (design §7.2).
 *
 * Pure ESM, no React, no DOM, no import.meta.env, so the same module runs
 * under Vite and under `node --test`. Renderers place berths only from
 * `berth.position`; they never compute positions from berth numbers.
 */
import { LAYOUTS_BY_CLASS } from './configs.js';
import { TYPE_LABELS, CLASS_OPTIONS } from './labels.js';

export { LAYOUTS_BY_CLASS, TYPE_LABELS, CLASS_OPTIONS };
export { aisleRow, seatRow, seatGridRows } from './seatGrid.js';

/**
 * @typedef {'LB'|'MB'|'UB'|'SL'|'SU'|'WS'|'MS'|'AS'} BerthType
 *
 * @typedef {(
 *   { zone:'main', stack:0|1, level:0|1|2 } |
 *   { zone:'side', level:0|1 } |
 *   { zone:'compartment', stack:0|1, level:0|1 } |
 *   { zone:'seat', across:number }
 * )} BerthPosition
 *
 * @typedef {Object} Berth
 * @property {number} berthNo        1..capacity, unique in the layout
 * @property {BerthType} type
 * @property {string} sectionId      e.g. 'bay-3', 'cmp-B', 'row-7'
 * @property {number} sectionIndex   1-based, equals server bayOf()
 * @property {BerthPosition} position
 *
 * @typedef {Object} Section
 * @property {string} id
 * @property {number} index
 * @property {'bay'|'compartment'|'row'} kind
 * @property {string} label
 * @property {number} stacks
 * @property {boolean} hasSide
 * @property {Berth[]} berths
 * @property {Array<{stack:number}>} [emptySlots]
 * @property {Array<{across:number}>} [emptySeats]
 * @property {'table'|null} [markerAfter]
 *
 * @typedef {Object} CoachLayout
 * @property {string} id
 * @property {string} travelClass
 * @property {'ICF'|'LHB'} family
 * @property {'tiered'|'compartment'|'seating'} kind
 * @property {number} capacity
 * @property {string} coachPrefix
 * @property {number} mainLevels
 * @property {{ slots:number, aisleAfter:number }} [across]
 * @property {{ start:string[], end:string[] }} ends
 * @property {{ scheme:'bay'|'compartment'|'seat-row', text:string }} numbering
 * @property {Section[]} sections
 * @property {{ status:'verified'|'illustrative', basis:string, notes:string[],
 *              sources:Array<{label:string, url:string}> }} verification
 */

/** Berth lists per layout. Layouts are frozen, so the cache lives outside them. */
const BERTHS_CACHE = new WeakMap();

/** @returns {CoachLayout|null} */
export function getCoachLayout(travelClass) {
  if (typeof travelClass !== 'string' || !Object.hasOwn(LAYOUTS_BY_CLASS, travelClass)) return null;
  return LAYOUTS_BY_CLASS[travelClass];
}

/** All berths ordered 1..capacity (frozen array). */
export function listBerths(layout) {
  if (!layout) return [];
  let list = BERTHS_CACHE.get(layout);
  if (!list) {
    list = Object.freeze(
      layout.sections.flatMap((s) => s.berths).slice().sort((a, b) => a.berthNo - b.berthNo)
    );
    BERTHS_CACHE.set(layout, list);
  }
  return list;
}

const toBerthNo = (value) => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return NaN;
};

/** @returns {Berth|null} */
export function findBerth(layout, berthNo) {
  if (!layout) return null;
  const n = toBerthNo(berthNo);
  if (!Number.isInteger(n) || n < 1 || n > layout.capacity) return null;
  const berth = listBerths(layout)[n - 1];
  return berth && berth.berthNo === n ? berth : null;
}

/** @returns {Section|null} */
export function sectionOf(layout, berthNo) {
  const berth = findBerth(layout, berthNo);
  if (!berth) return null;
  return layout.sections.find((s) => s.id === berth.sectionId) ?? null;
}

/** 'Bay 3' | 'Cabin A' | 'Row 7', or '' when not found. */
export function sectionLabelFor(travelClass, berthNo) {
  return sectionOf(getCoachLayout(travelClass), berthNo)?.label ?? '';
}

/** Berth type code, or '' when the class or berth is unknown. */
export function berthTypeFor(travelClass, berthNo) {
  return findBerth(getCoachLayout(travelClass), berthNo)?.type ?? '';
}

/** Capacity of the class, or 0 for an unknown class (client validation fails closed). */
export function coachSize(travelClass) {
  return getCoachLayout(travelClass)?.capacity ?? 0;
}

/** Distinct berth types of a class in first-appearance order. */
export function berthTypesForClass(travelClass) {
  return [...new Set(listBerths(getCoachLayout(travelClass)).map((b) => b.type))];
}

/** 'Upper', 'Side Lower' ... Geometry first, then the stored snapshot type, then ''. */
export function berthTypeLabel(layout, berthNo, snapshotType) {
  const type = findBerth(layout, berthNo)?.type;
  if (type) return TYPE_LABELS[type] ?? '';
  return (snapshotType && TYPE_LABELS[snapshotType]) || '';
}

/** 'ICF layout · 72 berths' or 'LHB layout · 78 seats'. */
export function layoutSummary(layout) {
  if (!layout) return '';
  return `${layout.family} layout · ${layout.capacity} ${layout.kind === 'seating' ? 'seats' : 'berths'}`;
}

/* ---------------------------------------------------------------- validate */

const SCHEME_FOR_KIND = { tiered: 'bay', compartment: 'compartment', seating: 'seat-row' };
const SEAT_TYPES = ['WS', 'MS', 'AS'];

/**
 * Check the layout invariants (design §7.2, 1-7).
 * @returns {string[]} violations; empty when the layout is valid. Never throws.
 */
export function validateLayout(layout) {
  const errors = [];
  try {
    if (!layout || typeof layout !== 'object') return ['layout is missing'];
    const sections = Array.isArray(layout.sections) ? layout.sections : [];
    if (!sections.length) errors.push('layout has no sections');
    const all = sections.flatMap((s) => (Array.isArray(s.berths) ? s.berths : []));

    // 1. numbers are exactly 1..capacity, once each
    const seen = new Set();
    for (const b of all) {
      if (!Number.isInteger(b.berthNo) || b.berthNo < 1 || b.berthNo > layout.capacity) {
        errors.push(`berth ${b.berthNo} is outside 1..${layout.capacity}`);
      } else if (seen.has(b.berthNo)) {
        errors.push(`berth ${b.berthNo} appears more than once`);
      }
      seen.add(b.berthNo);
    }
    if (all.length !== layout.capacity) errors.push(`${all.length} berths, capacity ${layout.capacity}`);

    // 7. numbering scheme matches the kind
    if (!layout.numbering || layout.numbering.scheme !== SCHEME_FOR_KIND[layout.kind]) {
      errors.push(`numbering.scheme does not match kind ${layout.kind}`);
    }
    if (!layout.numbering || typeof layout.numbering.text !== 'string' || !layout.numbering.text.trim()) {
      errors.push('numbering.text is empty');
    }

    // 6. verification status and sources
    const v = layout.verification;
    if (!v || !['verified', 'illustrative'].includes(v.status)) {
      errors.push('verification.status must be verified or illustrative');
    } else if (v.status === 'verified' && !(Array.isArray(v.sources) && v.sources.length >= 2)) {
      errors.push('a verified layout needs at least two sources');
    }
    for (const src of v?.sources ?? []) {
      if (!src || typeof src.label !== 'string' || typeof src.url !== 'string' || !src.url.startsWith('https://')) {
        errors.push('every source needs a label and an https url');
      }
    }

    let prevMax = 0;
    sections.forEach((s, i) => {
      const where = `${layout.travelClass} ${s.id}`;
      const berths = Array.isArray(s.berths) ? s.berths : [];

      // 5. section order and berth membership
      if (s.index !== i + 1) errors.push(`${where}: index ${s.index}, expected ${i + 1}`);
      for (const b of berths) {
        if (b.sectionIndex !== s.index || b.sectionId !== s.id) {
          errors.push(`${where}: berth ${b.berthNo} points at another section`);
        }
      }
      const nums = berths.map((b) => b.berthNo).sort((a, b) => a - b);
      if (nums.length) {
        if (nums[0] <= prevMax) errors.push(`${where}: berth numbers decrease from the previous section`);
        if (nums[nums.length - 1] - nums[0] !== nums.length - 1) errors.push(`${where}: berth numbers are not contiguous`);
        prevMax = nums[nums.length - 1];
      }

      // 2. unique positions; empty slots never hold a berth
      const keys = new Set();
      for (const b of berths) {
        const p = b.position ?? {};
        const key = p.zone === 'seat' ? `seat:${p.across}` : `${p.zone}:${p.stack ?? '-'}:${p.level}`;
        if (keys.has(key)) errors.push(`${where}: two berths at ${key}`);
        keys.add(key);
      }
      for (const slot of s.emptySlots ?? []) {
        if (berths.some((b) => b.position?.stack === slot.stack && b.position?.zone !== 'side')) {
          errors.push(`${where}: empty stack ${slot.stack} holds a berth`);
        }
      }
      for (const gap of s.emptySeats ?? []) {
        if (berths.some((b) => b.position?.across === gap.across)) {
          errors.push(`${where}: empty seat ${gap.across} holds a berth`);
        }
      }

      // 3. / 4. types match their zone and level
      for (const b of berths) {
        const p = b.position ?? {};
        const at = `${where} berth ${b.berthNo}`;
        if (layout.kind === 'tiered') {
          if (s.kind !== 'bay') errors.push(`${where}: tiered layout with a ${s.kind} section`);
          if (p.zone === 'main') {
            const expected = layout.mainLevels === 2 ? ['LB', 'UB'] : ['LB', 'MB', 'UB'];
            if (expected[p.level] !== b.type) errors.push(`${at}: ${b.type} at main level ${p.level}`);
            if (!(p.stack >= 0 && p.stack < s.stacks)) errors.push(`${at}: stack ${p.stack} outside the bay`);
          } else if (p.zone === 'side') {
            if ((b.type === 'SL' && p.level !== 0) || (b.type === 'SU' && p.level !== 1) || !['SL', 'SU'].includes(b.type)) {
              errors.push(`${at}: ${b.type} at side level ${p.level}`);
            }
            if (!s.hasSide) errors.push(`${at}: side berth in a bay without side berths`);
          } else {
            errors.push(`${at}: zone ${p.zone} in a tiered layout`);
          }
        } else if (layout.kind === 'compartment') {
          if (p.zone !== 'compartment') errors.push(`${at}: zone ${p.zone} in a compartment layout`);
          if (!(p.stack >= 0 && p.stack < s.stacks)) errors.push(`${at}: stack ${p.stack} outside the compartment`);
          if (!((b.type === 'LB' && p.level === 0) || (b.type === 'UB' && p.level === 1))) {
            errors.push(`${at}: ${b.type} at compartment level ${p.level}`);
          }
        } else if (layout.kind === 'seating') {
          const { slots, aisleAfter } = layout.across ?? {};
          if (p.zone !== 'seat') errors.push(`${at}: zone ${p.zone} in a seating layout`);
          if (!SEAT_TYPES.includes(b.type)) errors.push(`${at}: ${b.type} in a seating layout`);
          if (!(Number.isInteger(p.across) && p.across >= 0 && p.across < slots)) {
            errors.push(`${at}: across ${p.across} outside 0..${slots - 1}`);
          }
          if (b.type === 'WS' && p.across !== 0 && p.across !== slots - 1) errors.push(`${at}: window seat away from a window`);
          if (b.type === 'AS' && p.across !== aisleAfter && p.across !== aisleAfter + 1) errors.push(`${at}: aisle seat away from the aisle`);
        } else {
          errors.push(`unknown layout kind ${layout.kind}`);
        }
      }

      // 3. each compartment stack holds exactly one LB and one UB
      if (layout.kind === 'compartment') {
        for (let stack = 0; stack < s.stacks; stack += 1) {
          const inStack = berths.filter((b) => b.position?.stack === stack);
          const lb = inStack.filter((b) => b.type === 'LB').length;
          const ub = inStack.filter((b) => b.type === 'UB').length;
          if (lb !== 1 || ub !== 1 || inStack.length !== 2) errors.push(`${where}: stack ${stack} needs one Lower and one Upper`);
        }
      }
    });
  } catch (err) {
    errors.push(`validateLayout failed: ${err.message}`);
  }
  return errors;
}
