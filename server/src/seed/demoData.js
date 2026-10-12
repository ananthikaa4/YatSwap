/**
 * Demo cast for `npm run seed`.
 *
 * Each user's `pnrs` refer to fixtures in MockPnrProvider, so seeded
 * journeys are identical to what a live PNR lookup would return.
 * `request` describes the swap request that is created for the FIRST pnr.
 */
'use strict';

/** Shared demo password (only used when Supabase is configured). */
const DEMO_PASSWORD = 'YatSwap@2026';

const ALL_SL = ['LB', 'MB', 'UB', 'SL', 'SU'];

const DEMO_USERS = [
  // ---------------- direct swap + priority assist --------------------------
  {
    email: 'ananya@yatswap.demo',
    displayName: 'Ananya Sharma',
    gender: 'female',
    language: 'hi',
    priorityCategory: 'pregnant',
    trustScore: 62,
    completedSwaps: 1,
    pnrs: ['1000000001', '1000000013'],
    request: {
      wantedBerthTypes: ['LB', 'SL'],
      sameCoachOnly: true,
      reason: 'Seven months pregnant - cannot climb to the upper berth.',
    },
  },
  {
    email: 'rajesh@yatswap.demo',
    displayName: 'Rajesh Iyer',
    gender: 'male',
    language: 'ta',
    trustScore: 78,
    completedSwaps: 4,
    pnrs: ['1000000002', '1000000014'],
    request: {
      wantedBerthTypes: ['UB'],
      sameCoachOnly: true,
      reason: 'Prefer the upper berth so I can sleep early.',
    },
  },

  // ---------------- 3-person chain swap ------------------------------------
  {
    email: 'meena@yatswap.demo',
    displayName: 'Meena Kumari',
    gender: 'female',
    language: 'hi',
    priorityCategory: 'senior',
    trustScore: 55,
    pnrs: ['1000000003'],
    request: {
      wantedBerthTypes: ['LB'],
      sameCoachOnly: true,
      reason: 'Senior citizen with knee pain.',
    },
  },
  {
    email: 'suresh@yatswap.demo',
    displayName: 'Suresh Patil',
    gender: 'male',
    language: 'mr',
    trustScore: 88,
    completedSwaps: 6,
    pnrs: ['1000000004'],
    request: {
      wantedBerthTypes: ['MB'],
      sameCoachOnly: true,
      reason: 'Happy to move to a middle berth.',
    },
  },
  {
    email: 'fatima@yatswap.demo',
    displayName: 'Fatima Khan',
    gender: 'female',
    language: 'en',
    trustScore: 70,
    completedSwaps: 2,
    pnrs: ['1000000005'],
    request: {
      wantedBerthTypes: ['UB'],
      sameCoachOnly: true,
      reason: 'Like the privacy of the upper berth.',
    },
  },

  // ---------------- family regroup (owner of 3 tickets) --------------------
  {
    email: 'lakshmi@yatswap.demo',
    displayName: 'Lakshmi Nair',
    gender: 'female',
    language: 'ml',
    trustScore: 66,
    completedSwaps: 1,
    pnrs: ['1000000006', '1000000007', '1000000008'],
    group: { name: 'Nair Family' },
    // No request - the regroup planner creates them for the family.
  },

  // ---------------- women-only match --------------------------------------
  {
    email: 'debjani@yatswap.demo',
    displayName: 'Debjani Bose',
    gender: 'female',
    language: 'bn',
    womenSafetyMode: true,
    trustScore: 74,
    completedSwaps: 3,
    pnrs: ['1000000009'],
    request: {
      wantedBerthTypes: ['LB'],
      sameCoachOnly: true,
      womenOnly: true,
      reason: 'Travelling alone at night, would like a lower berth next to women.',
    },
  },
  {
    email: 'priya@yatswap.demo',
    displayName: 'Priya Desai',
    gender: 'female',
    language: 'gu',
    womenSafetyMode: true,
    trustScore: 81,
    completedSwaps: 5,
    pnrs: ['1000000010'],
    request: {
      wantedBerthTypes: ['UB'],
      sameCoachOnly: true,
      womenOnly: true,
      reason: 'Upper berth is fine for me.',
    },
  },

  // ---------------- passengers who will help the family regroup ------------
  {
    email: 'arjun@yatswap.demo',
    displayName: 'Arjun Reddy',
    gender: 'male',
    language: 'te',
    trustScore: 58,
    pnrs: ['1000000011'],
    request: {
      wantedBerthTypes: ALL_SL,
      wantedCoaches: ['S9'],
      reason: 'My friends are in S9.',
    },
  },
  {
    email: 'harpreet@yatswap.demo',
    displayName: 'Harpreet Singh',
    gender: 'male',
    language: 'pa',
    trustScore: 92,
    completedSwaps: 9,
    pnrs: ['1000000012'],
    request: {
      wantedBerthTypes: ALL_SL,
      wantedCoaches: ['S3'],
      reason: 'Colleague is in S3.',
    },
  },
];

module.exports = { DEMO_USERS, DEMO_PASSWORD };
