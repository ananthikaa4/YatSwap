/**
 * Pure mappers from API responses to diagram marks (design §7.3).
 *
 * Only backend fields drive marks. There is deliberately no "available"
 * kind: the API reports open requests, match status and acceptance, never
 * free berths.
 *
 * @typedef {'yours'|'receive'|'participant'|'open'|'group'|'ineligible'} MarkKind
 * @typedef {{ berthNo:number, kind:MarkKind, tag:string, text:string, participant?:number }} BerthMark
 * @typedef {{ from:number, to:number, participant:number, label:string }} Exchange  same coach only
 */
import { berthTypeLabel, getCoachLayout } from './index.js';

const myIndexOf = (match) =>
  Number.isInteger(match.myIndex) && match.myIndex >= 0 ? match.myIndex : 0;

/** P-labels in ring order starting from me (participants[0] when myIndex is missing or < 0). */
export function participantLabels(match) {
  const n = match.participants.length;
  const start = myIndexOf(match);
  return match.participants.map((_, i) => `P${((i - start + n) % n) + 1}`);
}

/**
 * Marks for one journey's coach: your berth, why it can't swap (if so), and
 * other passengers' open requests (journey.coachPeers).
 * @returns {BerthMark[]}
 */
export function journeyMarks(journey, peers = journey?.coachPeers ?? []) {
  const marks = [];
  if (!journey) return marks;
  if (Number.isInteger(journey.berthNo)) {
    marks.push({ berthNo: journey.berthNo, kind: 'yours', tag: 'YOU', text: 'Your berth' });
    if (journey.eligibleForSwap === false) {
      const reason =
        journey.bookingStatus && journey.bookingStatus !== 'CNF' ? journey.bookingStatus : 'journey departed';
      marks.push({ berthNo: journey.berthNo, kind: 'ineligible', tag: 'N/A', text: `Not eligible to swap: ${reason}` });
    }
  }
  for (const peer of Array.isArray(peers) ? peers : []) {
    if (!Number.isInteger(peer?.berthNo)) continue;
    const wants = Array.isArray(peer.wants) && peer.wants.length ? ` Wants ${peer.wants.join(' or ')}.` : '';
    marks.push({
      berthNo: peer.berthNo,
      kind: 'open',
      tag: 'OPEN',
      text: `Another passenger here is open to swapping.${wants}`,
    });
  }
  return marks;
}

/**
 * Caption and connector style for a match status.
 * @returns {{ style:'proposed'|'accepted'|'completed'|'declined', text:string }}
 */
export function matchStatusCaption(match) {
  const ps = Array.isArray(match?.participants) ? match.participants : [];
  const n = ps.length;
  switch (match?.status) {
    case 'proposed':
      return { style: 'proposed', text: `Proposed · ${ps.filter((p) => p.accepted).length} of ${n} accepted` };
    case 'accepted':
      return {
        style: 'accepted',
        text: `Accepted · confirm on board (${ps.filter((p) => p.confirmedOnBoard).length} of ${n} confirmed)`,
      };
    case 'completed':
      return { style: 'completed', text: 'Swap completed' };
    case 'declined':
      return { style: 'declined', text: 'Declined or cancelled by a participant' };
    default:
      return { style: 'declined', text: `Status: ${match?.status}` };
  }
}

/** "P1 (you) takes S4/20 Lower from P2" - type word from layout geometry first. */
function stepText(match, i, labels) {
  const n = match.participants.length;
  const gets = match.participants[i].getsBerth;
  const type = berthTypeLabel(getCoachLayout(match.travelClass), gets.berthNo, gets.berthType);
  const you = i === myIndexOf(match) ? ' (you)' : '';
  return `${labels[i]}${you} takes ${gets.coach}/${gets.berthNo}${type ? ` ${type}` : ''} from ${labels[(i + 1) % n]}`;
}

/**
 * One view per coach involved in a match. Ring rule from the server:
 * participant i receives participant (i+1) mod n's givesBerth, so each
 * participant gets exactly one mark, on the berth they give.
 * @returns {Array<{ coach:string, marks:BerthMark[], exchanges:Exchange[], steps:string[] }>}
 */
export function matchCoachViews(match) {
  const ps = match.participants;
  const n = ps.length;
  const labels = participantLabels(match);
  const me = myIndexOf(match);
  const style = matchStatusCaption(match).style;
  const pNum = (i) => Number(labels[i].slice(1)); // 'P3' -> 3
  const at = (b) => `${b.coach}/${b.berthNo}`;
  const views = new Map(); // coach -> { coach, marks, exchanges, steps }
  const view = (coach) =>
    views.get(coach) ?? views.set(coach, { coach, marks: [], exchanges: [], steps: [] }).get(coach);

  for (let i = 0; i < n; i++) {
    const p = ps[i];
    const give = p.givesBerth; // berth this participant hands over
    const arriving = (i - 1 + n) % n; // the participant who receives `give`
    const kind = i === me ? 'yours' : i === (me + 1) % n ? 'receive' : 'participant';
    const tag = kind === 'yours' ? 'YOU' : kind === 'receive' ? 'GET' : labels[i];
    const text = [
      kind === 'yours'
        ? 'Your berth'
        : kind === 'receive'
          ? `You get this berth from ${labels[i]}`
          : `${labels[i]} gives this berth`,
      match.status === 'proposed' ? `${labels[i]} ${p.accepted ? 'accepted' : 'waiting'}` : null,
      match.status === 'accepted'
        ? `${labels[i]} ${p.confirmedOnBoard ? 'confirmed on board' : 'not yet on board'}`
        : null,
      p.getsBerth.coach !== give.coach ? `${labels[i]} moves to ${at(p.getsBerth)}` : null,
      ps[arriving].givesBerth.coach !== give.coach
        ? `${labels[arriving]} arrives from ${at(ps[arriving].givesBerth)}`
        : null,
    ]
      .filter(Boolean)
      .join('. ');
    view(give.coach).marks.push({ berthNo: give.berthNo, kind, tag, text, participant: pNum(i) });

    // Exchange connector: only for same-coach moves, never for declined/unknown status
    if (p.getsBerth.coach === give.coach && style !== 'declined') {
      view(give.coach).exchanges.push({
        from: give.berthNo,
        to: p.getsBerth.berthNo,
        participant: pNum(i),
        label: labels[i],
      });
    }
    // Step: listed under the coach the participant moves INTO
    view(p.getsBerth.coach).steps.push({ order: pNum(i), text: stepText(match, i, labels) });
  }

  const myCoach = ps[me]?.givesBerth?.coach;
  const coaches = [...views.keys()];
  const ordered = [
    ...coaches.filter((c) => c === myCoach),
    ...coaches.filter((c) => c !== myCoach).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  ];
  return ordered.map((coach) => {
    const v = views.get(coach);
    return { ...v, steps: v.steps.sort((a, b) => a.order - b.order).map((s) => s.text) };
  });
}

/** Regroup: the group's berths in the target coach. */
export function groupMarks(berthNos) {
  return (Array.isArray(berthNos) ? berthNos : [])
    .filter((n) => Number.isInteger(n))
    .map((berthNo) => ({ berthNo, kind: 'group', tag: 'GRP', text: 'Your group' }));
}
