/**
 * Builders that expand the compact numbering rules (design §6.2) into
 * explicit sections with one entry per berth. Only configs.js uses them.
 * Every berth gets its number from its position in the build order, so a
 * section's berths are always listed in berth-number order.
 */

/** @typedef {import('./index.js').Section} Section */

/** Recursively Object.freeze a layout (sections, berths, positions, arrays). */
export function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const value of Object.values(obj)) deepFreeze(value);
  }
  return obj;
}

/** Main-berth types by level for 3-tier and 2-tier stacks. */
const MAIN_TYPES = { 3: ['LB', 'MB', 'UB'], 2: ['LB', 'UB'] };

/**
 * Tiered bays (SL, 3A, 2A, 3E).
 * Full bay: stack 0 (lower → upper), stack 1 (lower → upper), then side SL, SU.
 * An optional partial last bay fills stack 0 only and may omit the side berths;
 * stack 1 is kept as a structural empty slot so the bay keeps the shared grid.
 * @param {{ fullBays:number, mainLevels:2|3, partial?:{ hasSide:boolean } }} spec
 * @returns {Section[]}
 */
export function tieredBays({ fullBays, mainLevels, partial }) {
  const levels = MAIN_TYPES[mainLevels];
  const sections = [];
  let n = 0;

  const bay = (stackCount, hasSide) => {
    const index = sections.length + 1;
    const id = `bay-${index}`;
    const berths = [];
    const add = (type, position) => {
      n += 1;
      berths.push({ berthNo: n, type, sectionId: id, sectionIndex: index, position });
    };
    for (let stack = 0; stack < stackCount; stack += 1) {
      levels.forEach((type, level) => add(type, { zone: 'main', stack, level }));
    }
    if (hasSide) {
      add('SL', { zone: 'side', level: 0 });
      add('SU', { zone: 'side', level: 1 });
    }
    const emptySlots = [];
    for (let stack = stackCount; stack < 2; stack += 1) emptySlots.push({ stack });
    sections.push({ id, index, kind: 'bay', label: `Bay ${index}`, stacks: 2, hasSide, berths, emptySlots });
  };

  for (let k = 0; k < fullBays; k += 1) bay(2, true);
  if (partial) bay(1, partial.hasSide);
  return sections;
}

/**
 * 1A compartments in coach order. A cabin has two stacks (L, U each), a coupe one.
 * @param {Array<{ letter:string, type:'cabin'|'coupe' }>} spec
 * @returns {Section[]}
 */
export function compartments(spec) {
  let n = 0;
  return spec.map(({ letter, type }, i) => {
    const index = i + 1;
    const id = `cmp-${letter}`;
    const stacks = type === 'cabin' ? 2 : 1;
    const berths = [];
    for (let stack = 0; stack < stacks; stack += 1) {
      for (const [level, berthType] of ['LB', 'UB'].entries()) {
        n += 1;
        berths.push({
          berthNo: n,
          type: berthType,
          sectionId: id,
          sectionIndex: index,
          position: { zone: 'compartment', stack, level },
        });
      }
    }
    return {
      id,
      index,
      kind: 'compartment',
      label: `${type === 'cabin' ? 'Cabin' : 'Coupe'} ${letter}`,
      stacks,
      hasSide: false,
      berths,
      emptySlots: [],
    };
  });
}

/**
 * Seat rows (CC, EC, 2S). Each row lists its seats in seat-number order with
 * their type and across-slot (0 = reference-left window).
 * @param {Array<{ seats:Array<{ type:string, across:number }>, emptySeats?:Array<{across:number}>, markerAfter?:'table'|null }>} rows
 * @returns {Section[]}
 */
export function seatRows(rows) {
  let n = 0;
  return rows.map((row, i) => {
    const index = i + 1;
    const id = `row-${index}`;
    const berths = row.seats.map(({ type, across }) => {
      n += 1;
      return { berthNo: n, type, sectionId: id, sectionIndex: index, position: { zone: 'seat', across } };
    });
    return {
      id,
      index,
      kind: 'row',
      label: `Row ${index}`,
      stacks: 0,
      hasSide: false,
      berths,
      emptySeats: row.emptySeats ?? [],
      markerAfter: row.markerAfter ?? null,
    };
  });
}
