/**
 * Unit tests for the family regroup planner, plus the engine's
 * "regroup" match type.
 */
'use strict';

const { planRegroup } = require('../src/services/regroup');
const { planMatches } = require('../src/services/matchEngine');

const m = (journeyId, coach, berthNo, berthType = 'LB') => ({ journeyId, coach, berthNo, berthType, bay: Math.floor((berthNo - 1) / 8) + 1 });
const ALL = ['LB', 'MB', 'UB', 'SL', 'SU'];

describe('planRegroup', () => {
  test('already together -> no swaps', () => {
    const plan = planRegroup([m('a', 'S4', 1), m('b', 'S4', 2)]);
    expect(plan.together).toBe(true);
    expect(plan.swapsNeeded).toBe(0);
    expect(plan.targetCoach).toBe('S4');
  });

  test('picks the coach that already holds most members (fewest swaps)', () => {
    const plan = planRegroup([m('a', 'S4', 1), m('b', 'S4', 2), m('c', 'S7', 40)]);
    expect(plan.targetCoach).toBe('S4');
    expect(plan.swapsNeeded).toBe(1);
    expect(plan.movers.map((x) => x.journeyId)).toEqual(['c']);
  });

  test('tie broken by available helpers', () => {
    const members = [m('lakshmi', 'S6', 12), m('ravi', 'S9', 45, 'MB'), m('anu', 'S3', 7, 'SL')];
    const helpers = [
      { coach: 'S6', berthType: 'MB', wantedBerthTypes: ALL, wantedCoaches: ['S9'], sameCoachOnly: false },
      { coach: 'S6', berthType: 'SL', wantedBerthTypes: ALL, wantedCoaches: ['S3'], sameCoachOnly: false },
    ];
    const plan = planRegroup(members, helpers);
    expect(plan.targetCoach).toBe('S6');
    expect(plan.swapsNeeded).toBe(2);
    expect(plan.movers.every((x) => x.helperAvailable)).toBe(true);
  });

  test('a helper who insists on staying in their coach does not count', () => {
    const members = [m('a', 'S1', 1), m('b', 'S2', 1)];
    const helpers = [{ coach: 'S2', berthType: 'LB', wantedBerthTypes: ALL, wantedCoaches: [], sameCoachOnly: true }];
    const plan = planRegroup(members, helpers);
    expect(plan.movers[0].helperAvailable).toBe(false);
  });
});

describe('engine regroup type', () => {
  test('a cycle containing a group request is typed "regroup"', () => {
    const base = { wantedCoaches: [], sameCoachOnly: false, womenOnly: false, allowChain: true, priorityCategory: 'none', trustScore: 50 };
    const family = { ...base, id: 'ravi', userId: 'lakshmi', journeyId: 'j1', groupId: 'g1', berth: { coach: 'S9', berthNo: 45, berthType: 'MB', travelClass: 'SL' }, wantedBerthTypes: ALL, wantedCoaches: ['S6'] };
    const helper = { ...base, id: 'arjun', userId: 'arjun', journeyId: 'j2', berth: { coach: 'S6', berthNo: 13, berthType: 'MB', travelClass: 'SL' }, wantedBerthTypes: ALL, wantedCoaches: ['S9'] };
    const [match] = planMatches([family, helper]);
    expect(match.type).toBe('regroup');
    expect(match.summary).toMatch(/regroup/i);
  });
});
