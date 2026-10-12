/**
 * Family regroup planner (PURE - unit-tested in tests/regroup.test.js)
 * =====================================================================
 *
 * Goal: bring every member of a group into ONE coach with the fewest swaps.
 *
 * Each member who is outside the target coach needs exactly one swap, so
 * "fewest swaps" = "choose the coach that already holds the most members".
 * Ties are broken by how likely the swaps are to actually happen:
 *
 *   1. fewest members to move
 *   2. most movers who already have a HELPER - another passenger in the
 *      target coach with an open request who would accept the mover's berth
 *   3. most members already sharing one bay in the target coach
 *   4. coach name (stable, predictable output)
 *
 * The controller then creates a swap request for every mover
 * ("any berth type, in coach <target>") and runs the matching engine.
 */
'use strict';

/**
 * @typedef {{ journeyId:string, coach:string, berthNo:number, berthType:string, bay:number }} Member
 * @typedef {{ coach:string, berthType:string, wantedBerthTypes:string[], wantedCoaches:string[], sameCoachOnly:boolean }} Helper
 */

/** Would this helper (sitting in `coach`) take the mover's berth? */
function helps(helper, mover, targetCoach) {
  if (helper.coach !== targetCoach) return false;
  if (!helper.wantedBerthTypes.includes(mover.berthType)) return false;
  if (helper.sameCoachOnly) return false; // they won't leave the target coach
  if (helper.wantedCoaches.length && !helper.wantedCoaches.includes(mover.coach)) return false;
  return true;
}

/** Size of the biggest group of members sharing one bay in `coach`. */
function largestBay(members, coach) {
  const counts = new Map();
  members.filter((m) => m.coach === coach).forEach((m) => counts.set(m.bay, (counts.get(m.bay) || 0) + 1));
  let best = { bay: null, count: 0 };
  counts.forEach((count, bay) => {
    if (count > best.count) best = { bay, count };
  });
  return best;
}

/**
 * @param {Member[]} members
 * @param {Helper[]} helpers  open requests from OTHER passengers on the same train/date
 */
function planRegroup(members, helpers = []) {
  if (!members.length) {
    return { targetCoach: null, together: true, swapsNeeded: 0, movers: [], stay: [], candidates: [] };
  }

  const coaches = [...new Set(members.map((m) => m.coach))];

  const candidates = coaches.map((coach) => {
    const movers = members.filter((m) => m.coach !== coach);
    const moversWithHelper = movers.filter((m) => helpers.some((h) => helps(h, m, coach))).length;
    const bay = largestBay(members, coach);
    return { coach, swapsNeeded: movers.length, moversWithHelper, bay: bay.bay, membersInBay: bay.count };
  });

  candidates.sort(
    (a, b) =>
      a.swapsNeeded - b.swapsNeeded ||
      b.moversWithHelper - a.moversWithHelper ||
      b.membersInBay - a.membersInBay ||
      a.coach.localeCompare(b.coach, 'en', { numeric: true })
  );

  const best = candidates[0];
  const movers = members
    .filter((m) => m.coach !== best.coach)
    .map((m) => ({ ...m, helperAvailable: helpers.some((h) => helps(h, m, best.coach)) }));
  const stay = members.filter((m) => m.coach === best.coach);

  return {
    targetCoach: best.coach,
    targetBay: best.bay,
    together: movers.length === 0,
    swapsNeeded: movers.length,
    movers,
    stay,
    candidates,
  };
}

module.exports = { planRegroup, helps };
