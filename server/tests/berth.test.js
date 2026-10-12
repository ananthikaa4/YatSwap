/**
 * Unit tests for the coach geometry tables (src/utils/berth.js).
 * The client's coach-layout model is checked against these same tables.
 */
'use strict';

const {
  berthTypeFor,
  bayOf,
  coachSize,
  berthTypesForClass,
  coachNamesFor,
} = require('../src/utils/berth');

const types = (cls, from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => berthTypeFor(cls, from + i));

describe('berth geometry', () => {
  test('2A: partial bay 8 is 43 LB, 44 UB, 45 SL, 46 SU', () => {
    expect(types('2A', 43, 46)).toEqual(['LB', 'UB', 'SL', 'SU']);
    expect(bayOf('2A', 46)).toBe(8);
  });

  test('CC: 3 + 2 rows with 4-seat first and last rows', () => {
    expect(types('CC', 1, 4)).toEqual(['WS', 'MS', 'AS', 'WS']);
    expect(types('CC', 5, 9)).toEqual(['WS', 'MS', 'AS', 'AS', 'WS']);
    expect(berthTypeFor('CC', 39)).toBe('WS');
    expect(types('CC', 75, 78)).toEqual(['WS', 'MS', 'AS', 'WS']);
    expect(bayOf('CC', 78)).toBe(16);
  });

  test('EC: 2 + 2 rows, 56 seats', () => {
    expect(types('EC', 1, 4)).toEqual(['WS', 'AS', 'AS', 'WS']);
    expect(coachSize('EC')).toBe(56);
  });

  test('3E: partial bay 11 is 81 LB, 82 MB, 83 UB', () => {
    expect(types('3E', 81, 83)).toEqual(['LB', 'MB', 'UB']);
    expect(bayOf('3E', 83)).toBe(11);
  });

  test('1A: cabins and coupes A..H', () => {
    expect(bayOf('1A', 5)).toBe(2);
    expect(bayOf('1A', 7)).toBe(3);
    expect(bayOf('1A', 21)).toBe(8);
  });

  test('SL / 3A fixture berths keep their types', () => {
    expect(berthTypeFor('SL', 20)).toBe('LB');
    expect(berthTypeFor('SL', 22)).toBe('UB');
    expect(berthTypeFor('SL', 23)).toBe('SL');
    expect(berthTypeFor('SL', 24)).toBe('SU');
    expect(types('SL', 28, 30)).toEqual(['LB', 'MB', 'UB']);
    expect(types('3A', 28, 30)).toEqual(['LB', 'MB', 'UB']);
  });

  test('2S: window, aisle and last seat', () => {
    expect(berthTypeFor('2S', 1)).toBe('WS');
    expect(berthTypeFor('2S', 3)).toBe('AS');
    expect(berthTypeFor('2S', 6)).toBe('WS');
    expect(berthTypeFor('2S', 108)).toBe('WS');
  });

  test('berthTypesForClass(CC) lists the seat types in order', () => {
    expect(berthTypesForClass('CC')).toEqual(['WS', 'MS', 'AS']);
  });

  test('coachSize is unchanged for the existing classes', () => {
    expect(['SL', '3A', '2A', '1A', 'CC', '2S'].map(coachSize)).toEqual([72, 64, 46, 24, 78, 108]);
  });

  test('out-of-range bayOf -> null', () => {
    expect(bayOf('SL', 0)).toBeNull();
    expect(bayOf('SL', 73)).toBeNull();
    expect(bayOf('2A', 47)).toBeNull();
    expect(bayOf('CC', 'x')).toBeNull();
  });

  test('coachNamesFor uses the new coach codes', () => {
    expect(coachNamesFor('EC', 2)).toEqual(['E1', 'E2']);
  });
});
