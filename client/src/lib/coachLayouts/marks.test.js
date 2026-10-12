/**
 * node:test suite for the API → diagram mark mappers (design §7.3, §13.2).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  participantLabels,
  journeyMarks,
  matchCoachViews,
  matchStatusCaption,
  groupMarks,
} from './marks.js';

const KINDS = ['yours', 'receive', 'participant', 'open', 'group', 'ineligible'];
const berth = (coach, berthNo, berthType) => ({ coach, berthNo, berthType });

/** Build a ring match: participant i gets participant (i+1)%n's berth. */
function ring(gives, extra = {}, flags = []) {
  const n = gives.length;
  return {
    status: 'proposed',
    travelClass: 'SL',
    myIndex: 0,
    ...extra,
    participants: gives.map((g, i) => ({
      givesBerth: g,
      getsBerth: gives[(i + 1) % n],
      accepted: false,
      confirmedOnBoard: false,
      ...(flags[i] ?? {}),
    })),
  };
}

const allMarks = (views) => views.flatMap((v) => v.marks);
const assertKnownKinds = (marks) => {
  for (const m of marks) assert.ok(KINDS.includes(m.kind), `unexpected kind ${m.kind}`);
};

test('direct same-coach match: one view, YOU + GET, 2 exchanges, 2 steps', () => {
  const me = berth('S4', 22, 'UB');
  const other = berth('S4', 20, 'LB');
  const views = matchCoachViews(ring([me, other]));
  assert.equal(views.length, 1);
  const [v] = views;
  assert.equal(v.coach, 'S4');
  assert.deepEqual(v.marks.map((m) => [m.berthNo, m.tag]), [[22, 'YOU'], [20, 'GET']]);
  assert.deepEqual(v.exchanges, [
    { from: 22, to: 20, participant: 1, label: 'P1' },
    { from: 20, to: 22, participant: 2, label: 'P2' },
  ]);
  assert.deepEqual(v.steps, ['P1 (you) takes S4/20 Lower from P2', 'P2 takes S4/22 Upper from P1']);
});

test('cross-coach direct match: two views, no connectors, moves to / arrives from', () => {
  const me = berth('S9', 12, 'UB');
  const other = berth('S4', 23, 'SL');
  // me in S9 to make coach ordering visible: my coach first even though S4 < S9
  const views = matchCoachViews(ring([me, other]));
  assert.deepEqual(views.map((v) => v.coach), ['S9', 'S4']);
  for (const v of views) {
    assert.equal(v.marks.length, 1);
    assert.equal(v.exchanges.length, 0);
    assert.equal(v.steps.length, 1);
  }
  const [mine, theirs] = views;
  assert.match(mine.marks[0].text, /P1 moves to S4\/23/);
  assert.match(mine.marks[0].text, /P2 arrives from S4\/23/);
  assert.match(theirs.marks[0].text, /P2 moves to S9\/12/);
  assert.match(theirs.marks[0].text, /P1 arrives from S9\/12/);
  // SL 12 is a Lower by geometry; the stale snapshot 'UB' is ignored
  assert.equal(mine.steps[0], 'P2 takes S9/12 Lower from P1');
  assert.equal(theirs.steps[0], 'P1 (you) takes S4/23 Side Lower from P2');
});

test('cross-coach texts with S4 as my coach', () => {
  const views = matchCoachViews(ring([berth('S4', 23, 'SL'), berth('S9', 12, 'UB')]));
  assert.deepEqual(views.map((v) => v.coach), ['S4', 'S9']);
  assert.match(views[0].marks[0].text, /P1 moves to S9\/12/);
  assert.match(views[0].marks[0].text, /P2 arrives from S9\/12/);
  assert.match(views[1].marks[0].text, /P2 moves to S4\/23/);
  assert.match(views[1].marks[0].text, /P1 arrives from S4\/23/);
});

test('3-chain in one coach: YOU, GET, P3 and ring-direction exchanges', () => {
  const gives = [berth('S5', 30, 'UB'), berth('S5', 28, 'LB'), berth('S5', 29, 'MB')];
  const match = ring(gives);
  const [v] = matchCoachViews(match);
  assert.deepEqual(v.marks.map((m) => m.tag), ['YOU', 'GET', 'P3']);
  assert.deepEqual(v.exchanges.map((e) => e.label), ['P1', 'P2', 'P3']);
  match.participants.forEach((p, i) => {
    assert.equal(v.exchanges[i].from, p.givesBerth.berthNo);
    assert.equal(v.exchanges[i].to, p.getsBerth.berthNo);
  });
  assert.deepEqual(v.steps.map((s) => s.slice(0, 2)), ['P1', 'P2', 'P3']);
});

test('every berth of a match appears in exactly one mark', () => {
  const cases = [
    ring([berth('S4', 22), berth('S4', 20)]),
    ring([berth('S4', 23), berth('S9', 12)]),
    ring([berth('S5', 30), berth('S5', 28), berth('S5', 29)]),
    ring([berth('S5', 30), berth('S6', 1), berth('S5', 29)], { myIndex: 2 }),
  ];
  for (const match of cases) {
    const keys = allMarks(matchCoachViews(match)).map((m) => m.berthNo);
    const perView = matchCoachViews(match).map((v) => v.marks.map((m) => `${v.coach}/${m.berthNo}`));
    const flat = perView.flat();
    assert.equal(new Set(flat).size, flat.length);
    assert.equal(keys.length, match.participants.length);
    const expected = match.participants.map((p) => `${p.givesBerth.coach}/${p.givesBerth.berthNo}`).sort();
    assert.deepEqual([...flat].sort(), expected);
  }
});

test('proposed: accepted / waiting text; accepted: on-board text', () => {
  const gives = [berth('S4', 22, 'UB'), berth('S4', 20, 'LB')];
  const proposed = matchCoachViews(ring(gives, {}, [{}, { accepted: true }]))[0];
  const get = proposed.marks.find((m) => m.tag === 'GET');
  const you = proposed.marks.find((m) => m.tag === 'YOU');
  assert.match(get.text, /P2 accepted/);
  assert.match(you.text, /P1 waiting/);
  assert.equal(matchStatusCaption(ring(gives, {}, [{}, { accepted: true }])).text, 'Proposed · 1 of 2 accepted');

  const acc = ring(gives, { status: 'accepted' }, [{ accepted: true }, { accepted: true, confirmedOnBoard: true }]);
  const v = matchCoachViews(acc)[0];
  assert.match(v.marks.find((m) => m.tag === 'GET').text, /P2 confirmed on board/);
  assert.match(v.marks.find((m) => m.tag === 'YOU').text, /P1 not yet on board/);
  assert.deepEqual(matchStatusCaption(acc), { style: 'accepted', text: 'Accepted · confirm on board (1 of 2 confirmed)' });
  assert.deepEqual(matchStatusCaption({ ...acc, status: 'completed' }), { style: 'completed', text: 'Swap completed' });
});

test('participantLabels follows myIndex; marks and exchanges agree', () => {
  const gives = [berth('S5', 30, 'UB'), berth('S5', 28, 'LB'), berth('S5', 29, 'MB')];
  const match = ring(gives, { myIndex: 1 });
  const labels = participantLabels(match);
  assert.deepEqual(labels, ['P3', 'P1', 'P2']);
  const [v] = matchCoachViews(match);
  match.participants.forEach((p, i) => {
    const mark = v.marks.find((m) => m.berthNo === p.givesBerth.berthNo);
    assert.equal(mark.participant, Number(labels[i].slice(1)));
    const ex = v.exchanges.find((e) => e.from === p.givesBerth.berthNo);
    assert.equal(ex.label, labels[i]);
  });
  assert.equal(v.marks.find((m) => m.berthNo === 28).tag, 'YOU');
  assert.equal(v.marks.find((m) => m.berthNo === 29).tag, 'GET');
  assert.equal(v.marks.find((m) => m.berthNo === 30).tag, 'P3');
  assert.deepEqual(v.steps.map((s) => s.slice(0, 2)), ['P1', 'P2', 'P3']);

  const { myIndex, ...noIndex } = match;
  assert.deepEqual(participantLabels(noIndex), ['P1', 'P2', 'P3']);
  assert.deepEqual(participantLabels({ ...match, myIndex: -1 }), ['P1', 'P2', 'P3']);
});

test('declined match keeps marks but has no exchanges', () => {
  const match = ring([berth('S4', 22), berth('S4', 20)], { status: 'declined', declinedBy: 'u1' });
  const [v] = matchCoachViews(match);
  assert.equal(v.marks.length, 2);
  assert.deepEqual(v.exchanges, []);
  assert.deepEqual(matchStatusCaption(match), { style: 'declined', text: 'Declined or cancelled by a participant' });
});

test('unknown status is treated as declined', () => {
  const match = ring([berth('S4', 22), berth('S4', 20)], { status: 'weird' });
  const [v] = matchCoachViews(match);
  assert.equal(v.marks.length, 2);
  assert.deepEqual(v.exchanges, []);
  assert.deepEqual(matchStatusCaption(match), { style: 'declined', text: 'Status: weird' });
});

test('ineligible journey adds an ineligible mark to your berth', () => {
  const rac = journeyMarks({ berthNo: 5, bookingStatus: 'RAC', eligibleForSwap: false, coachPeers: [] });
  assert.deepEqual(rac.map((m) => m.kind), ['yours', 'ineligible']);
  assert.equal(rac[1].berthNo, 5);
  assert.equal(rac[1].text, 'Not eligible to swap: RAC');
  const past = journeyMarks({ berthNo: 5, bookingStatus: 'CNF', eligibleForSwap: false, coachPeers: [] });
  assert.equal(past[1].text, 'Not eligible to swap: journey departed');
  const ok = journeyMarks({ berthNo: 5, bookingStatus: 'CNF', eligibleForSwap: true, coachPeers: [] });
  assert.deepEqual(ok.map((m) => m.kind), ['yours']);
});

test('peers map to open only; empty coachPeers gives only yours', () => {
  const marks = journeyMarks({
    berthNo: 22,
    eligibleForSwap: true,
    coachPeers: [
      { berthNo: 20, berthType: 'LB', wants: ['LB', 'SL'] },
      { berthNo: 7, berthType: 'SL', wants: [] },
    ],
  });
  assert.deepEqual(marks.map((m) => [m.berthNo, m.kind, m.tag]), [[22, 'yours', 'YOU'], [20, 'open', 'OPEN'], [7, 'open', 'OPEN']]);
  assert.equal(marks[1].text, 'Another passenger here is open to swapping. Wants LB or SL.');
  assert.deepEqual(journeyMarks({ berthNo: 22, eligibleForSwap: true, coachPeers: [] }).map((m) => m.kind), ['yours']);
  assert.deepEqual(journeyMarks({ berthNo: 22, eligibleForSwap: true }).map((m) => m.kind), ['yours']);
});

test('step text uses the geometry type over the snapshot', () => {
  const match = ring([berth('A1', 1, 'LB'), berth('A1', 45, 'LB')], { travelClass: '2A' });
  const [v] = matchCoachViews(match);
  assert.equal(v.steps[0], 'P1 (you) takes A1/45 Side Lower from P2');
});

test('groupMarks', () => {
  assert.deepEqual(groupMarks([3, 4]), [
    { berthNo: 3, kind: 'group', tag: 'GRP', text: 'Your group' },
    { berthNo: 4, kind: 'group', tag: 'GRP', text: 'Your group' },
  ]);
  assert.deepEqual(groupMarks(null), []);
});

test('no invented kinds and no berths the input did not mention', () => {
  const journey = {
    berthNo: 22,
    bookingStatus: 'WL',
    eligibleForSwap: false,
    coachPeers: [{ berthNo: 20, berthType: 'LB', wants: ['UB'] }],
  };
  const jm = journeyMarks(journey);
  assertKnownKinds(jm);
  assert.deepEqual([...new Set(jm.map((m) => m.berthNo))].sort((a, b) => a - b), [20, 22]);

  for (const status of ['proposed', 'accepted', 'completed', 'declined', 'weird']) {
    const match = ring([berth('S5', 30), berth('S5', 28), berth('S9', 1)], { status });
    const marks = allMarks(matchCoachViews(match));
    assertKnownKinds(marks);
    assert.ok(marks.every((m) => m.kind !== 'available'));
    const mentioned = new Set(match.participants.flatMap((p) => [p.givesBerth.berthNo, p.getsBerth.berthNo]));
    assert.ok(marks.every((m) => mentioned.has(m.berthNo)));
  }
});
