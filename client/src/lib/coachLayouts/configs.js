/**
 * One coach layout per supported class (design §6.2, §7.1).
 *
 * Berth numbers, types and positions are transcribed from public reference
 * plans; see each config's `verification` for its sources and status.
 * "verified" means a public third-party plan plus an independent second
 * source agree - it does NOT mean an official Indian Railways layout.
 * Every config is deep-frozen.
 */
import { compartments, deepFreeze, seatRows, tieredBays } from './builders.js';

/* ---------------------------------------------------------------- sources */

const etrain = (code, name) => ({
  label: `etrain.info coach layout: ${name}`,
  url: `https://etrain.info/page/seatmap/${code}`,
});
const W1 = {
  label: 'Wikipedia: Indian Railways coaching stock',
  url: 'https://en.wikipedia.org/wiki/Indian_Railways_coaching_stock',
};
const W2 = {
  label: 'Wikipedia: LHB coach (capacity table)',
  url: 'https://en.wikipedia.org/wiki/LHB_coach',
};

const THIRD_PARTY_NOTE =
  'Based on third-party reference plans and Wikipedia, not on Indian Railways, IRCTC or RDSO drawings. Real coaches can differ (refurbished rakes, ICF vs LHB).';
const VERIFIED_BASIS =
  'Berth-by-berth numbering transcribed from a public reference plan and corroborated by an independent second source.';

/* ------------------------------------------------------------------- ends */

const STD_END = ['door', 'toilet', 'toilet'];

/* ---------------------------------------------------------------- configs */

const SL = {
  id: 'SL-ICF-72',
  travelClass: 'SL',
  family: 'ICF',
  kind: 'tiered',
  capacity: 72,
  coachPrefix: 'S',
  mainLevels: 3,
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'bay',
    text: '9 bays of 8. Bay k starts at b = 8(k−1): b+1 Lower, b+2 Middle, b+3 Upper (start-side stack); b+4 Lower, b+5 Middle, b+6 Upper (facing stack); b+7 Side Lower, b+8 Side Upper.',
  },
  sections: tieredBays({ fullBays: 9, mainLevels: 3 }),
  verification: {
    status: 'verified',
    basis: VERIFIED_BASIS,
    notes: [
      THIRD_PARTY_NOTE,
      'The LHB sleeper (80 berths) numbers 1–72 the same way and adds one bay; it is not modelled.',
    ],
    sources: [etrain('SL', 'Sleeper (SL)'), W1],
  },
};

const A3 = {
  id: '3A-ICF-64',
  travelClass: '3A',
  family: 'ICF',
  kind: 'tiered',
  capacity: 64,
  coachPrefix: 'B',
  mainLevels: 3,
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'bay',
    text: '8 bays of 8, numbered as Sleeper: b+1..b+3 and b+4..b+6 Lower/Middle/Upper, b+7 Side Lower, b+8 Side Upper.',
  },
  sections: tieredBays({ fullBays: 8, mainLevels: 3 }),
  verification: {
    status: 'verified',
    basis: VERIFIED_BASIS,
    notes: [
      THIRD_PARTY_NOTE,
      'The LHB AC 3 tier (72 berths) numbers 1–64 the same way and adds one bay; it is not modelled.',
    ],
    sources: [etrain('3A', 'AC 3 Tier (3A)'), W1],
  },
};

const A2 = {
  id: '2A-ICF-46',
  travelClass: '2A',
  family: 'ICF',
  kind: 'tiered',
  capacity: 46,
  coachPrefix: 'A',
  mainLevels: 2,
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'bay',
    text: '7 bays of 6. Bay k starts at b = 6(k−1): b+1 Lower, b+2 Upper; b+3 Lower, b+4 Upper; b+5 Side Lower, b+6 Side Upper. Bay 8: 43 Lower, 44 Upper (no facing pair), 45 Side Lower, 46 Side Upper.',
  },
  sections: tieredBays({ fullBays: 7, mainLevels: 2, partial: { hasSide: true } }),
  verification: {
    status: 'verified',
    basis: VERIFIED_BASIS,
    notes: [
      THIRD_PARTY_NOTE,
      'The LHB AC 2 tier numbers berths 45/46 as Lower/Upper; this ICF layout has them as Side Lower/Side Upper.',
    ],
    sources: [etrain('2A', 'AC 2 Tier (2A)'), W1],
  },
};

const A1 = {
  id: '1A-LHB-24',
  travelClass: '1A',
  family: 'LHB',
  kind: 'compartment',
  capacity: 24,
  coachPrefix: 'H',
  mainLevels: 2,
  ends: { start: STD_END, end: ['attendant', 'door', 'toilet', 'shower'] },
  numbering: {
    scheme: 'compartment',
    text: 'Cabins (4) and coupes (2) in the order A, B, C, D, E, F, G, H. Assumed sequential from cabin A: odd = Lower, even = Upper.',
  },
  sections: compartments([
    { letter: 'A', type: 'cabin' },
    { letter: 'B', type: 'coupe' },
    { letter: 'C', type: 'cabin' },
    { letter: 'D', type: 'coupe' },
    { letter: 'E', type: 'coupe' },
    { letter: 'F', type: 'cabin' },
    { letter: 'G', type: 'coupe' },
    { letter: 'H', type: 'cabin' },
  ]),
  verification: {
    status: 'illustrative',
    basis: 'Cabin and coupe order taken from a public reference plan; berth numbering inside the compartments is assumed.',
    notes: [
      'The reference plan shows no berth numbers, so numbering is assumed sequential from cabin A (odd = Lower, even = Upper).',
      'Wikipedia also describes a 26-berth variant with five cabins and three coupes.',
      'The ICF First AC (22 berths, different compartment order) is not modelled.',
      THIRD_PARTY_NOTE,
    ],
    sources: [etrain('1A_LHB', 'First AC LHB (1A)'), W1, W2],
  },
};

const E3 = {
  id: '3E-LHB-83',
  travelClass: '3E',
  family: 'LHB',
  kind: 'tiered',
  capacity: 83,
  coachPrefix: 'M',
  mainLevels: 3,
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'bay',
    text: '10 bays of 8, numbered as Sleeper, then bay 11 with 81 Lower, 82 Middle, 83 Upper and no side berths.',
  },
  sections: tieredBays({ fullBays: 10, mainLevels: 3, partial: { hasSide: false } }),
  verification: {
    status: 'illustrative',
    basis: 'Plan transcribed from a public reference, but sources disagree on capacity.',
    notes: [
      'Capacity conflict: the reference plan and the Wikipedia LHB table give 83 berths; Wikipedia’s coaching-stock article gives 81.',
      THIRD_PARTY_NOTE,
    ],
    sources: [etrain('3E', 'AC 3 Tier Economy (3E)'), W2, W1],
  },
};

const ccRowEnd = { seats: [
  { type: 'WS', across: 0 }, { type: 'MS', across: 1 }, { type: 'AS', across: 3 }, { type: 'WS', across: 4 },
], emptySeats: [{ across: 2 }] };
const ccRow = { seats: [
  { type: 'WS', across: 0 }, { type: 'MS', across: 1 }, { type: 'AS', across: 2 },
  { type: 'AS', across: 3 }, { type: 'WS', across: 4 },
] };

const CC = {
  id: 'CC-LHB-78',
  travelClass: 'CC',
  family: 'LHB',
  kind: 'seating',
  capacity: 78,
  coachPrefix: 'C',
  mainLevels: 0,
  across: { slots: 5, aisleAfter: 2 },
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'seat-row',
    text: '16 rows, 3 + aisle + 2. Rows 1 and 16 have 4 seats (W, M ‖ A, W). Row r (2–15) starts at 5r−5: Window, Middle, Aisle ‖ Aisle, Window.',
  },
  sections: seatRows(
    Array.from({ length: 16 }, (_, i) => {
      const r = i + 1;
      const row = r === 1 || r === 16 ? ccRowEnd : ccRow;
      return { seats: row.seats, emptySeats: row.emptySeats ?? [], markerAfter: r === 8 ? 'table' : null };
    })
  ),
  verification: {
    status: 'verified',
    basis: VERIFIED_BASIS,
    notes: [THIRD_PARTY_NOTE, 'Double-decker and older ICF chair cars are not modelled.'],
    sources: [etrain('CC_LHB', 'AC Chair Car LHB (CC)'), W1, W2],
  },
};

const EC = {
  id: 'EC-LHB-56',
  travelClass: 'EC',
  family: 'LHB',
  kind: 'seating',
  capacity: 56,
  coachPrefix: 'E',
  mainLevels: 0,
  across: { slots: 4, aisleAfter: 1 },
  ends: { start: STD_END, end: ['pantry', 'door', 'toilet', 'toilet'] },
  numbering: {
    scheme: 'seat-row',
    text: '14 rows, 2 + aisle + 2. Row r: 4r−3 Window, 4r−2 Aisle ‖ 4r−1 Aisle, 4r Window.',
  },
  sections: seatRows(
    Array.from({ length: 14 }, (_, i) => ({
      seats: [
        { type: 'WS', across: 0 }, { type: 'AS', across: 1 },
        { type: 'AS', across: 2 }, { type: 'WS', across: 3 },
      ],
      markerAfter: i + 1 === 7 ? 'table' : null,
    }))
  ),
  verification: {
    status: 'illustrative',
    basis: 'The LHB 56-seat plan is shown; sources disagree on capacity by variant.',
    notes: [
      'Capacity varies by variant: Wikipedia’s coaching-stock article gives 46 seats for AC Executive Class (variant not stated); the reference plan and the Wikipedia LHB table give 56.',
      THIRD_PARTY_NOTE,
    ],
    sources: [etrain('EC_LHB', 'AC Executive Chair Car LHB (EC)'), W2, W1],
  },
};

const S2_TYPES = ['WS', 'MS', 'AS', 'AS', 'MS', 'WS'];

const S2 = {
  id: '2S-ICF-108',
  travelClass: '2S',
  family: 'ICF',
  kind: 'seating',
  capacity: 108,
  coachPrefix: 'D',
  mainLevels: 0,
  across: { slots: 6, aisleAfter: 2 },
  ends: { start: STD_END, end: STD_END },
  numbering: {
    scheme: 'seat-row',
    text: '18 rows of 6. Row r holds 6r−5 to 6r: Window, Middle, Aisle, Aisle, Middle, Window. Odd rows ascend from the left window, even rows descend.',
  },
  sections: seatRows(
    Array.from({ length: 18 }, (_, i) => {
      const odd = (i + 1) % 2 === 1;
      return { seats: S2_TYPES.map((type, k) => ({ type, across: odd ? k : 5 - k })) };
    })
  ),
  verification: {
    status: 'verified',
    basis: VERIFIED_BASIS,
    notes: [THIRD_PARTY_NOTE, 'Seat facing is not modelled. The LHB second sitting (106 seats) is not modelled.'],
    sources: [etrain('2S', 'Second Sitting (2S)'), W1],
  },
};

/** Every supported class → its deep-frozen layout. */
export const LAYOUTS_BY_CLASS = deepFreeze({
  SL,
  '3A': A3,
  '2A': A2,
  '1A': A1,
  '3E': E3,
  CC,
  EC,
  '2S': S2,
});
