/**
 * Berth helpers - a thin facade over the coach-layout model
 * (src/lib/coachLayouts), which mirrors server/src/utils/berth.js.
 */
import {
  berthTypeLabel,
  findBerth,
  getCoachLayout,
} from '../lib/coachLayouts/index.js';

export { berthTypeFor, coachSize, berthTypesForClass } from '../lib/coachLayouts/index.js';

export const isLowerBerth = (type) => type === 'LB' || type === 'SL';

/** 1-based bay / compartment / row of a berth, or null when it does not exist. */
export const bayOf = (travelClass, berthNo) =>
  findBerth(getCoachLayout(travelClass), berthNo)?.sectionIndex ?? null;

/**
 * Type code and label for display. Geometry first; the stored snapshot type
 * is only used when the berth is not in the layout.
 * @returns {{ code:string, label:string }}
 */
export function berthDisplay(travelClass, berthNo, snapshotType) {
  const layout = getCoachLayout(travelClass);
  return {
    code: findBerth(layout, berthNo)?.type ?? snapshotType ?? '',
    label: berthTypeLabel(layout, berthNo, snapshotType),
  };
}

