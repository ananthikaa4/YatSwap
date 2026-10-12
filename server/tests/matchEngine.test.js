/**
 * Unit tests for the pure matching engine (no database needed).
 * Run: npm test
 */
'use strict';

const {
  wantsBerthOf,
  buildGraph,
  findCycles,
  rankProposals,
  planMatches,
  cycleKey,
  scoreCycle,
} = require('../src/services/matchEngine');

/** Small factory so each test only states what matters. */
let seq = 0;
function node(overrides = {}) {
  seq += 1;
  const { berth, ...rest } = overrides;
  return {
    id: `r${seq}`,
    userId: `u${seq}`,
    journeyId: `j${seq}`,
    berth: { coach: 'S4', berthNo: seq, berthType: 'UB', travelClass: 'SL', ...berth },
    wantedBerthTypes: ['LB'],
    wantedCoaches: [],
    sameCoachOnly: false,
    womenOnly: false,
    allowChain: true,
    gender: 'male',
    priorityCategory: 'none',
    trustScore: 50,
    createdAt: new Date(2026, 0, 1, 0, seq),
    ...rest,
  };
}

beforeEach(() => {
  seq = 0;
});

describe('wantsBerthOf (edge rule)', () => {
  test('true when the other berth type is wanted', () => {
    const a = node({ wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' } });
    expect(wantsBerthOf(a, b)).toBe(true);
  });

  test('false for a different travel class (no class upgrades)', () => {
    const a = node({ wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB', travelClass: '3A' } });
    expect(wantsBerthOf(a, b)).toBe(false);
  });

  test('respects sameCoachOnly', () => {
    const a = node({ wantedBerthTypes: ['LB'], sameCoachOnly: true });
    const b = node({ berth: { berthType: 'LB', coach: 'S5' } });
    expect(wantsBerthOf(a, b)).toBe(false);
  });

  test('respects wantedCoaches', () => {
    const a = node({ wantedBerthTypes: ['LB'], wantedCoaches: ['S9'] });
    const inS4 = node({ berth: { berthType: 'LB', coach: 'S4' } });
    const inS9 = node({ berth: { berthType: 'LB', coach: 'S9' } });
    expect(wantsBerthOf(a, inS4)).toBe(false);
    expect(wantsBerthOf(a, inS9)).toBe(true);
  });

  test('never matches a user with themselves', () => {
    const a = node({ wantedBerthTypes: ['LB'] });
    const b = node({ userId: a.userId, berth: { berthType: 'LB' } });
    expect(wantsBerthOf(a, b)).toBe(false);
  });
});

describe('direct swaps', () => {
  test('A(UB, wants LB) <-> B(LB, wants UB) is one direct match', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });

    const [m, ...rest] = planMatches([a, b]);
    expect(rest).toHaveLength(0);
    expect(m.type).toBe('direct');
    expect(m.requestIds.sort()).toEqual([a.id, b.id].sort());

    // Ring rule: each participant gets the berth of the next one.
    const pa = m.participants.find((p) => p.request === a.id);
    expect(pa.givesBerth.berthType).toBe('UB');
    expect(pa.getsBerth.berthType).toBe('LB');
  });

  test('no match when only one side wants the swap', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['SU'] });
    expect(planMatches([a, b])).toHaveLength(0);
  });
});

describe('women safety', () => {
  test('womenOnly passenger is not matched with a man', () => {
    const a = node({ gender: 'female', womenOnly: true, berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ gender: 'male', berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });
    expect(planMatches([a, b])).toHaveLength(0);
  });

  test('womenOnly passenger is matched with a woman', () => {
    const a = node({ gender: 'female', womenOnly: true, berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ gender: 'female', berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });
    expect(planMatches([a, b])).toHaveLength(1);
  });

  test('a chain containing a womenOnly passenger must be all women', () => {
    const a = node({ gender: 'female', womenOnly: true, berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ gender: 'female', berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const c = node({ gender: 'male', berth: { berthType: 'MB' }, wantedBerthTypes: ['UB'] });
    // c is never adjacent to a in the cycle direction a->b->c->a ... but c->a IS an edge,
    // so the pairwise rule already blocks it; either way no proposal may appear.
    expect(planMatches([a, b, c])).toHaveLength(0);
  });
});

describe('chain swaps', () => {
  test('finds a 3-way chain when no direct pair exists', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const c = node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['UB'] });

    const plan = planMatches([a, b, c]);
    expect(plan).toHaveLength(1);
    expect(plan[0].type).toBe('chain');
    expect(plan[0].length).toBe(3);

    // Everyone gets the type they asked for.
    for (const p of plan[0].participants) {
      const n = [a, b, c].find((x) => x.id === p.request);
      expect(n.wantedBerthTypes).toContain(p.getsBerth.berthType);
    }
  });

  test('finds a 4-way chain', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const c = node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['SU'] });
    const d = node({ berth: { berthType: 'SU' }, wantedBerthTypes: ['UB'] });
    const plan = planMatches([a, b, c, d]);
    expect(plan).toHaveLength(1);
    expect(plan[0].length).toBe(4);
  });

  test('ignores cycles longer than 4', () => {
    const types = ['UB', 'LB', 'MB', 'SU', 'SL'];
    const nodes = types.map((t, i) => node({ berth: { berthType: t }, wantedBerthTypes: [types[(i + 1) % 5]] }));
    expect(planMatches(nodes)).toHaveLength(0);
  });

  test('respects allowChain = false', () => {
    const a = node({ allowChain: false, berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const c = node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['UB'] });
    expect(planMatches([a, b, c])).toHaveLength(0);
  });

  test('each cycle is reported once (no rotations)', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const c = node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['UB'] });
    expect(findCycles(buildGraph([a, b, c]))).toHaveLength(1);
  });
});

describe('ranking and selection', () => {
  test('prefers a direct swap over a chain using the same request', () => {
    // a can swap directly with b, or go round a 3-chain with c and d.
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });
    const c = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['MB'] });
    const d = node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['UB'] });

    const plan = planMatches([a, b, c, d]);
    const withA = plan.find((p) => p.requestIds.includes(a.id));
    expect(withA.type).toBe('direct');
  });

  test('priority assist: a senior wanting LB wins the only lower berth', () => {
    const lower = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });
    const youngUpper = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'], createdAt: new Date(2025, 0, 1) });
    const seniorUpper = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'], priorityCategory: 'senior' });

    const plan = planMatches([lower, youngUpper, seniorUpper]);
    expect(plan).toHaveLength(1);
    expect(plan[0].requestIds).toContain(seniorUpper.id);
    expect(plan[0].servesPriority).toBe(true);
  });

  test('every request appears in at most one proposal', () => {
    const nodes = [
      node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] }),
      node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] }),
      node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] }),
      node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] }),
      node({ berth: { berthType: 'MB' }, wantedBerthTypes: ['UB', 'LB'] }),
    ];
    const plan = planMatches(nodes);
    const ids = plan.flatMap((p) => p.requestIds);
    expect(new Set(ids).size).toBe(ids.length);
    expect(plan).toHaveLength(2);
  });

  test('excludedKeys skips a previously declined combination', () => {
    const a = node({ berth: { berthType: 'UB' }, wantedBerthTypes: ['LB'] });
    const b = node({ berth: { berthType: 'LB' }, wantedBerthTypes: ['UB'] });
    const excludedKeys = new Set([cycleKey([b.id, a.id])]);
    expect(rankProposals([a, b], { excludedKeys })).toHaveLength(0);
  });

  test('score rewards shorter cycles and same coach', () => {
    const two = [node(), node()];
    const three = [node(), node(), node()];
    expect(scoreCycle(two)).toBeGreaterThan(scoreCycle(three));

    const sameCoach = [node({ berth: { coach: 'S4' } }), node({ berth: { coach: 'S4' } })];
    const diffCoach = [node({ berth: { coach: 'S4' } }), node({ berth: { coach: 'S5' } })];
    expect(scoreCycle(sameCoach)).toBeGreaterThan(scoreCycle(diffCoach));
  });
});

describe('seeded demo scenario', () => {
  test('produces the direct, chain and women-only matches the demo relies on', () => {
    const f = (o) => node({ ...o, berth: { travelClass: 'SL', ...o.berth } });
    const pool = [
      f({ id: 'ananya', priorityCategory: 'pregnant', gender: 'female', berth: { coach: 'S4', berthNo: 22, berthType: 'UB' }, wantedBerthTypes: ['LB', 'SL'], sameCoachOnly: true }),
      f({ id: 'rajesh', berth: { coach: 'S4', berthNo: 20, berthType: 'LB' }, wantedBerthTypes: ['UB'], sameCoachOnly: true }),
      f({ id: 'meena', priorityCategory: 'senior', gender: 'female', berth: { coach: 'S5', berthNo: 30, berthType: 'UB' }, wantedBerthTypes: ['LB'], sameCoachOnly: true }),
      f({ id: 'suresh', berth: { coach: 'S5', berthNo: 28, berthType: 'LB' }, wantedBerthTypes: ['MB'], sameCoachOnly: true }),
      f({ id: 'fatima', gender: 'female', berth: { coach: 'S5', berthNo: 29, berthType: 'MB' }, wantedBerthTypes: ['UB'], sameCoachOnly: true }),
      f({ id: 'debjani', gender: 'female', womenOnly: true, berth: { coach: 'S6', berthNo: 14, berthType: 'UB' }, wantedBerthTypes: ['LB'], sameCoachOnly: true }),
      f({ id: 'priya', gender: 'female', womenOnly: true, berth: { coach: 'S6', berthNo: 9, berthType: 'LB' }, wantedBerthTypes: ['UB'], sameCoachOnly: true }),
      f({ id: 'arjun', berth: { coach: 'S6', berthNo: 13, berthType: 'MB' }, wantedBerthTypes: ['LB', 'MB', 'UB', 'SL', 'SU'], wantedCoaches: ['S9'] }),
    ];

    const plan = planMatches(pool);
    const sets = plan.map((p) => [...p.requestIds].sort().join(','));

    expect(sets).toContain('ananya,rajesh');
    expect(sets).toContain('fatima,meena,suresh');
    expect(sets).toContain('debjani,priya');
    expect(plan.find((p) => p.requestIds.includes('arjun'))).toBeUndefined();
  });
});
