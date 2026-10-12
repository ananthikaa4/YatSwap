/**
 * YatSwap matching engine
 * =======================
 *
 * PURE functions - no database, no Express. The match controller turns open
 * SwapRequests into plain "nodes", calls `planMatches(nodes)`, and saves the
 * result. Keeping the algorithm pure makes it easy to unit-test (see
 * tests/matchEngine.test.js) and easy to explain.
 *
 * 1. GRAPH
 *    Every open request on the same train + date is a node. We draw a
 *    directed edge  A -> B  when "A wants B's berth":
 *      - same travel class (a berth swap must never become a class upgrade)
 *      - B's berth type is in A.wantedBerthTypes
 *      - B's coach satisfies A.wantedCoaches and A.sameCoachOnly
 *      - women safety: if either side is womenOnly, the other must be female
 *
 * 2. CYCLES
 *    A swap is possible exactly when the edges form a cycle:
 *      A -> B -> A          direct swap (length 2)
 *      A -> B -> C -> A     chain swap  (length 3 or 4)
 *    We find every cycle of length 2..4 with a depth-bounded DFS. Each cycle
 *    is reported once by only starting from its smallest node index.
 *
 * 3. RANKING  (best first)
 *    a) cycles that give a LOWER berth to a priority passenger
 *       (senior / pregnant / disabled)                 -> priority assist
 *    b) shorter cycles (fewer people to coordinate)
 *    c) higher score (trust, same coach)
 *    d) older requests first (fairness)
 *
 * 4. SELECTION
 *    Walk the ranked list greedily; accept a cycle only if none of its
 *    requests is already used. So every request ends up in AT MOST ONE
 *    proposed match.
 */
'use strict';

const LOWER = ['LB', 'SL'];
const DEFAULT_MAX_LENGTH = 4;
/** Safety valve so a pathological pool can't hang the server. */
const MAX_CYCLES = 5000;

/**
 * @typedef {Object} MatchNode
 * @property {string} id               SwapRequest id
 * @property {string} userId
 * @property {string} journeyId
 * @property {{coach:string, berthNo:number, berthType:string, travelClass:string}} berth
 * @property {string[]} wantedBerthTypes
 * @property {string[]} wantedCoaches
 * @property {boolean} sameCoachOnly
 * @property {boolean} womenOnly
 * @property {boolean} allowChain
 * @property {string}  [gender]
 * @property {string}  [priorityCategory]  none|senior|pregnant|disabled
 * @property {number}  [trustScore]
 * @property {Date|string|number} [createdAt]
 * @property {string|null} [groupId]   set for family-regroup requests
 */

const isPriority = (node) => Boolean(node.priorityCategory) && node.priorityCategory !== 'none';
const isFemale = (node) => node.gender === 'female';

/** Does A want B's berth? (pure berth/coach preference check) */
function wantsBerthOf(a, b) {
  if (a.userId === b.userId) return false; // never swap with yourself
  if (a.berth.travelClass !== b.berth.travelClass) return false;
  if (!a.wantedBerthTypes.includes(b.berth.berthType)) return false;
  if (a.sameCoachOnly && a.berth.coach !== b.berth.coach) return false;
  if (a.wantedCoaches?.length && !a.wantedCoaches.includes(b.berth.coach)) return false;
  return true;
}

/** Women safety: a womenOnly passenger only meets women. */
const womenSafePair = (a, b) => (!a.womenOnly || isFemale(b)) && (!b.womenOnly || isFemale(a));

/** In a chain everyone shares one chat, so the rule applies to the whole group. */
const womenSafeGroup = (nodes) => !nodes.some((n) => n.womenOnly) || nodes.every(isFemale);

/**
 * Build the adjacency list: adj[i] = indices j such that i wants j's berth.
 * @param {MatchNode[]} nodes
 * @returns {number[][]}
 */
function buildGraph(nodes) {
  return nodes.map((a, i) =>
    nodes.reduce((out, b, j) => {
      if (i !== j && wantsBerthOf(a, b) && womenSafePair(a, b)) out.push(j);
      return out;
    }, [])
  );
}

/**
 * All simple directed cycles of length 2..maxLength.
 * Each cycle is an array of node indices in edge order, starting at its
 * smallest index (so it is reported exactly once).
 */
function findCycles(adj, maxLength = DEFAULT_MAX_LENGTH) {
  const cycles = [];
  const n = adj.length;

  for (let start = 0; start < n && cycles.length < MAX_CYCLES; start += 1) {
    const path = [start];
    const onPath = new Set(path);

    const dfs = (u) => {
      for (const v of adj[u]) {
        if (cycles.length >= MAX_CYCLES) return;
        if (v === start) {
          if (path.length >= 2) cycles.push([...path]);
        } else if (v > start && !onPath.has(v) && path.length < maxLength) {
          path.push(v);
          onPath.add(v);
          dfs(v);
          path.pop();
          onPath.delete(v);
        }
      }
    };

    dfs(start);
  }
  return cycles;
}

/** Order-independent key for a set of request ids (used to skip declined matches). */
const cycleKey = (requestIds) => [...requestIds].map(String).sort().join('|');

const snapshot = (berth) => ({ coach: berth.coach, berthNo: berth.berthNo, berthType: berth.berthType });

const label = (berth) => `${berth.coach}/${berth.berthNo} ${berth.berthType}`;

/**
 * Turn a cycle of nodes into a match proposal.
 * Ring rule: participant i GIVES their own berth and GETS the berth of
 * participant i+1 (the one they wanted).
 */
function describeCycle(cycleNodes) {
  const n = cycleNodes.length;

  const participants = cycleNodes.map((node, i) => {
    const next = cycleNodes[(i + 1) % n];
    return {
      request: node.id,
      user: node.userId,
      journey: node.journeyId,
      givesBerth: snapshot(node.berth),
      getsBerth: snapshot(next.berth),
    };
  });

  // Priority passengers who end up on a lower berth.
  const priorityReceivers = cycleNodes.filter(
    (node, i) => isPriority(node) && LOWER.includes(cycleNodes[(i + 1) % n].berth.berthType)
  ).length;

  const score = scoreCycle(cycleNodes, priorityReceivers);

  // A swap that moves a family member towards their group is a "regroup".
  const isRegroup = cycleNodes.some((c) => c.groupId);
  const route =
    n === 2
      ? `${label(cycleNodes[0].berth)} ⇄ ${label(cycleNodes[1].berth)}`
      : `${cycleNodes.map((c) => label(c.berth)).join(' → ')} → back to start`;
  const summary = isRegroup
    ? `Family regroup: ${route}`
    : n === 2
      ? `Direct swap: ${route}`
      : `${n}-way chain: ${route}`;

  let type = n === 2 ? 'direct' : 'chain';
  if (isRegroup) type = 'regroup';

  return {
    type,
    womenOnly: cycleNodes.some((c) => c.womenOnly),
    length: n,
    participants,
    requestIds: cycleNodes.map((c) => c.id),
    servesPriority: priorityReceivers > 0,
    priorityReceivers,
    score,
    summary,
    oldest: Math.min(...cycleNodes.map((c) => new Date(c.createdAt || 0).getTime())),
  };
}

/**
 * 0-100 quality score.
 *   base by length     2 -> 70, 3 -> 55, 4 -> 40
 *   priority assist    +10 per priority passenger getting a lower berth (max +20)
 *   trust              average trust 50 = 0, each 5 points = +/-1 (capped +/-10)
 *   same coach         +5 if nobody has to change coach
 */
function scoreCycle(cycleNodes, priorityReceivers = 0) {
  const base = { 2: 70, 3: 55, 4: 40 }[cycleNodes.length] ?? 30;
  const priority = Math.min(20, priorityReceivers * 10);
  const avgTrust = cycleNodes.reduce((s, c) => s + (c.trustScore ?? 50), 0) / cycleNodes.length;
  const trust = Math.max(-10, Math.min(10, Math.round((avgTrust - 50) / 5)));
  const sameCoach = cycleNodes.every((c) => c.berth.coach === cycleNodes[0].berth.coach) ? 5 : 0;
  return Math.max(0, Math.min(100, base + priority + trust + sameCoach));
}

/** Comparator implementing the ranking rules from the header comment. */
function compareProposals(a, b) {
  return (
    Number(b.servesPriority) - Number(a.servesPriority) ||
    b.priorityReceivers - a.priorityReceivers ||
    a.length - b.length ||
    b.score - a.score ||
    a.oldest - b.oldest
  );
}

/**
 * Every valid proposal, best first (no de-duplication across requests yet).
 * @param {MatchNode[]} nodes
 * @param {{maxLength?:number, excludedKeys?:Set<string>}} [options]
 */
function rankProposals(nodes, { maxLength = DEFAULT_MAX_LENGTH, excludedKeys = new Set() } = {}) {
  const adj = buildGraph(nodes);

  return findCycles(adj, maxLength)
    .map((idx) => idx.map((i) => nodes[i]))
    .filter((cycle) => cycle.length === 2 || cycle.every((c) => c.allowChain !== false))
    .filter(womenSafeGroup)
    .filter((cycle) => !excludedKeys.has(cycleKey(cycle.map((c) => c.id))))
    .map(describeCycle)
    .sort(compareProposals);
}

/**
 * Greedy selection: best proposals first, each request used at most once.
 * @returns {ReturnType<typeof describeCycle>[]}
 */
function planMatches(nodes, options = {}) {
  const used = new Set();
  const selected = [];

  for (const proposal of rankProposals(nodes, options)) {
    if (proposal.requestIds.some((id) => used.has(id))) continue;
    proposal.requestIds.forEach((id) => used.add(id));
    selected.push(proposal);
  }
  return selected;
}

module.exports = {
  wantsBerthOf,
  womenSafePair,
  womenSafeGroup,
  buildGraph,
  findCycles,
  describeCycle,
  scoreCycle,
  rankProposals,
  planMatches,
  cycleKey,
  DEFAULT_MAX_LENGTH,
};
