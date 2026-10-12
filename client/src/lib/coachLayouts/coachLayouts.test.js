/**
 * node:test suite for the coach layout model (design §13.2).
 * Run with `npm test` in client/. Loading this file under plain Node also
 * proves the module rules (explicit .js imports, no import.meta.env).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import {
  getCoachLayout,
  findBerth,
  listBerths,
  sectionOf,
  sectionLabelFor,
  berthTypeFor,
  coachSize,
  berthTypesForClass,
  berthTypeLabel,
  layoutSummary,
  validateLayout,
  LAYOUTS_BY_CLASS,
} from './index.js';
import { CLASS_OPTIONS } from './labels.js';
import { aisleRow, seatRow, seatGridRows } from './seatGrid.js';

const require = createRequire(import.meta.url);
const server = require('../../../../server/src/utils/berth.js');
const { TRAVEL_CLASSES } = require('../../../../server/src/utils/constants.js');

const CLASSES = ['SL', '3A', '2A', '1A', 'CC', '2S', 'EC', '3E'];
const layouts = () => CLASSES.map((c) => getCoachLayout(c));

test('every config passes validateLayout', () => {
  for (const cls of CLASSES) assert.deepEqual(validateLayout(getCoachLayout(cls)), [], cls);
});

test('capacities', () => {
  const expected = { SL: 72, '3A': 64, '2A': 46, '1A': 24, CC: 78, '2S': 108, EC: 56, '3E': 83 };
  for (const [cls, cap] of Object.entries(expected)) {
    assert.equal(getCoachLayout(cls).capacity, cap, cls);
    assert.equal(coachSize(cls), cap, cls);
    assert.equal(listBerths(getCoachLayout(cls)).length, cap, cls);
  }
});

test('parity with the server berthTypeFor / bayOf / coachSize for every berth', () => {
  for (const cls of CLASSES) {
    const layout = getCoachLayout(cls);
    assert.equal(server.coachSize(cls), layout.capacity, `${cls} size`);
    for (const b of listBerths(layout)) {
      assert.equal(server.berthTypeFor(cls, b.berthNo), b.type, `${cls} ${b.berthNo} type`);
      assert.equal(server.bayOf(cls, b.berthNo), b.sectionIndex, `${cls} ${b.berthNo} section`);
    }
    assert.deepEqual(berthTypesForClass(cls), server.berthTypesForClass(cls), `${cls} types`);
  }
});

test('class parity: configs, CLASS_OPTIONS and server TRAVEL_CLASSES', () => {
  const serverSorted = [...TRAVEL_CLASSES].sort();
  assert.deepEqual(Object.keys(LAYOUTS_BY_CLASS).sort(), serverSorted);
  assert.deepEqual(CLASS_OPTIONS.map((o) => o.value).sort(), serverSorted);
});

test('every config is deep-frozen', () => {
  for (const layout of layouts()) {
    const s = layout.sections[0];
    assert.ok(Object.isFrozen(layout), layout.id);
    assert.ok(Object.isFrozen(s), layout.id);
    assert.ok(Object.isFrozen(s.berths[0]), layout.id);
    assert.ok(Object.isFrozen(s.berths[0].position), layout.id);
    assert.ok(Object.isFrozen(layout.ends) && Object.isFrozen(layout.numbering), layout.id);
    assert.ok(Object.isFrozen(layout.verification.sources[0]), layout.id);
  }
  assert.throws(() => {
    getCoachLayout('SL').capacity = 1;
  }, TypeError);
});

test('listBerths is cached and ordered', () => {
  const layout = getCoachLayout('2S');
  const a = listBerths(layout);
  assert.equal(a, listBerths(layout));
  assert.deepEqual(a.map((b) => b.berthNo), Array.from({ length: 108 }, (_, i) => i + 1));
});

test('lookups fail softly', () => {
  assert.equal(getCoachLayout('XX'), null);
  assert.equal(getCoachLayout(''), null);
  assert.equal(getCoachLayout('toString'), null);
  assert.equal(findBerth(getCoachLayout('SL'), 0), null);
  assert.equal(findBerth(getCoachLayout('SL'), 73), null);
  assert.equal(findBerth(getCoachLayout('SL'), 2.5), null);
  assert.equal(findBerth(null, 1), null);
  assert.equal(sectionOf(getCoachLayout('SL'), 99), null);
  assert.equal(sectionLabelFor('XX', 1), '');
  assert.equal(berthTypeFor('SL', 99), '');
  assert.equal(berthTypeFor('XX', 1), '');
  assert.equal(coachSize('XX'), 0);
  assert.deepEqual(berthTypesForClass('XX'), []);
});

test('labels and summaries', () => {
  assert.equal(sectionLabelFor('SL', 22), 'Bay 3');
  assert.equal(sectionLabelFor('1A', 5), 'Coupe B');
  assert.equal(sectionLabelFor('1A', 1), 'Cabin A');
  assert.equal(sectionLabelFor('CC', 40), 'Row 9');
  assert.equal(berthTypeLabel(getCoachLayout('2A'), 45, 'LB'), 'Side Lower');
  assert.equal(berthTypeLabel(getCoachLayout('SL'), 99, 'UB'), 'Upper');
  assert.equal(berthTypeLabel(null, 1, 'XX'), '');
  assert.equal(layoutSummary(getCoachLayout('SL')), 'ICF layout · 72 berths');
  assert.equal(layoutSummary(getCoachLayout('CC')), 'LHB layout · 78 seats');
  assert.deepEqual(berthTypesForClass('CC'), ['WS', 'MS', 'AS']);
});

test('compartment invariant and a bad layout is rejected', () => {
  const layout = getCoachLayout('1A');
  for (const s of layout.sections) {
    for (const b of s.berths) {
      assert.equal(b.position.zone, 'compartment');
      assert.ok(b.position.stack < s.stacks);
      assert.equal(b.position.level, b.type === 'LB' ? 0 : 1);
    }
  }
  const bad = structuredClone(layout);
  bad.sections[0].berths[1].position.level = 0; // UB at level 0
  assert.ok(validateLayout(bad).length > 0);
  assert.ok(validateLayout(null).length > 0);
});

test('seating layouts have no tiers; SL and 2A differ', () => {
  for (const cls of ['CC', 'EC', '2S']) {
    for (const b of listBerths(getCoachLayout(cls))) assert.ok(['WS', 'MS', 'AS'].includes(b.type), `${cls} ${b.berthNo}`);
  }
  assert.equal(getCoachLayout('SL').mainLevels, 3);
  assert.equal(getCoachLayout('2A').mainLevels, 2);
  assert.notEqual(getCoachLayout('SL').id, getCoachLayout('2A').id);
});

test('structure: 2A bay 8, 3E bay 11, CC rows 1 and 16', () => {
  const bay8 = getCoachLayout('2A').sections[7];
  assert.equal(bay8.stacks, 2);
  assert.equal(bay8.hasSide, true);
  assert.deepEqual(bay8.emptySlots, [{ stack: 1 }]);
  assert.ok(bay8.berths.every((b) => b.position.stack !== 1));
  assert.deepEqual(bay8.berths.map((b) => b.berthNo), [43, 44, 45, 46]);

  const bay11 = getCoachLayout('3E').sections[10];
  assert.equal(bay11.stacks, 2);
  assert.equal(bay11.hasSide, false);
  assert.deepEqual(bay11.emptySlots, [{ stack: 1 }]);
  assert.ok(bay11.berths.every((b) => b.position.zone !== 'side' && b.position.stack !== 1));
  assert.deepEqual(bay11.berths.map((b) => b.berthNo), [81, 82, 83]);

  const cc = getCoachLayout('CC');
  for (const [row, first] of [[cc.sections[0], 1], [cc.sections[15], 75]]) {
    assert.equal(row.berths.length, 4);
    assert.deepEqual(row.emptySeats, [{ across: 2 }]);
    assert.deepEqual(row.berths.map((b) => [b.berthNo, b.position.across]), [
      [first, 0], [first + 1, 1], [first + 2, 3], [first + 3, 4],
    ]);
    assert.ok(row.berths.every((b) => b.position.across !== 2));
  }
  assert.equal(cc.sections[7].markerAfter, 'table');
  assert.equal(getCoachLayout('EC').sections[6].markerAfter, 'table');
});

test('spot positions', () => {
  const sl = getCoachLayout('SL');
  assert.deepEqual(findBerth(sl, 22).position, { zone: 'main', stack: 1, level: 2 });
  assert.equal(findBerth(sl, 22).sectionIndex, 3);
  assert.deepEqual(findBerth(sl, 23).position, { zone: 'side', level: 0 });
  assert.deepEqual(findBerth(sl, 24).position, { zone: 'side', level: 1 });
  const s2 = getCoachLayout('2S');
  assert.equal(findBerth(s2, 12).position.across, 0);
  assert.equal(findBerth(s2, 7).position.across, 5);
  const cc = getCoachLayout('CC');
  assert.equal(findBerth(cc, 3).position.across, 3);
  assert.equal(findBerth(cc, 3).type, 'AS');
  assert.equal(findBerth(cc, 2).position.across, 1);
});

test('verification status and sources', () => {
  for (const cls of ['SL', '3A', '2A', 'CC', '2S']) {
    const v = getCoachLayout(cls).verification;
    assert.equal(v.status, 'verified', cls);
    assert.ok(v.sources.length >= 2, cls);
  }
  for (const cls of ['1A', '3E', 'EC']) {
    assert.equal(getCoachLayout(cls).verification.status, 'illustrative', cls);
    assert.ok(getCoachLayout(cls).verification.notes.length > 0, cls);
  }
  for (const layout of layouts()) {
    assert.ok(!/official/i.test(JSON.stringify(layout)), `${layout.id} never claims to be official`);
    assert.ok(layout.numbering.text.length > 0, layout.id);
  }
});

test('seat grid rows form a permutation', () => {
  for (const cls of ['CC', 'EC', '2S']) {
    const { across } = getCoachLayout(cls);
    const rows = [...Array.from({ length: across.slots }, (_, a) => seatRow(across, a)), aisleRow(across)].sort((a, b) => a - b);
    assert.deepEqual(rows, Array.from({ length: across.slots + 1 }, (_, i) => i + 1), cls);
    assert.equal(seatRow(across, 0), across.slots + 1, cls);
    const grid = seatGridRows(across);
    assert.equal(grid.total, across.slots + 1);
    assert.equal(grid.aisle, aisleRow(across));
  }
  const cc = getCoachLayout('CC').across;
  assert.deepEqual([4, 3, 2, 1, 0].map((a) => seatRow(cc, a)), [1, 2, 4, 5, 6]);
  assert.equal(aisleRow(cc), 3);
});

test('numbering-rule oracle (independent of builders and server tables)', () => {
  const SL8 = ['LB','MB','UB','LB','MB','UB','SL','SU'];
  const oracle = {
    SL: (n) => SL8[(n - 1) % 8], '3A': (n) => SL8[(n - 1) % 8],
    '3E': (n) => n <= 80 ? SL8[(n - 1) % 8] : ['LB','MB','UB'][n - 81],
    '2A': (n) => n >= 43 ? ['LB','UB','SL','SU'][n - 43] : ['LB','UB','LB','UB','SL','SU'][(n - 1) % 6],   // bay 8 partial: 43 LB, 44 UB, 45 SL, 46 SU
    '1A': (n) => n % 2 ? 'LB' : 'UB',
    CC: (n) => n <= 4 ? ['WS','MS','AS','WS'][n - 1] : n >= 75 ? ['WS','MS','AS','WS'][n - 75] : ['WS','MS','AS','AS','WS'][(n - 5) % 5],
    EC: (n) => ['WS','AS','AS','WS'][(n - 1) % 4],
    '2S': (n) => ['WS','MS','AS','AS','MS','WS'][(n - 1) % 6],
  };
  for (const [cls, f] of Object.entries(oracle))
    for (const b of listBerths(getCoachLayout(cls))) assert.equal(b.type, f(b.berthNo), `${cls} ${b.berthNo}`);
});
