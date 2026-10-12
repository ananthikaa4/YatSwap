/**
 * Grid rows for a seating section (design §9.2). One column with
 * `slots + 1` rows, 1-based from the top: the aisle takes one row and
 * slot 0 (reference-left window) is always the bottom row.
 *
 *   CC (5, 2):  across 4→1, 3→2, aisle→3, 2→4, 1→5, 0→6
 *   EC (4, 1):  across 3→1, 2→2, aisle→3, 1→4, 0→5
 *   2S (6, 2):  across 5→1, 4→2, 3→3, aisle→4, 2→5, 1→6, 0→7
 */

/** @param {{ slots:number, aisleAfter:number }} across */
export const aisleRow = ({ slots, aisleAfter }) => slots - aisleAfter;

/** @param {{ slots:number, aisleAfter:number }} across  @param {number} slot */
export const seatRow = ({ slots, aisleAfter }, slot) => (slots - slot) + (slot <= aisleAfter ? 1 : 0);

/**
 * Every row of a seating section at once.
 * @param {{ slots:number, aisleAfter:number }} across
 * @returns {{ total:number, aisle:number, seats:number[] }} seats[slot] = grid row of that slot
 */
export function seatGridRows(across) {
  return {
    total: across.slots + 1,
    aisle: aisleRow(across),
    seats: Array.from({ length: across.slots }, (_, slot) => seatRow(across, slot)),
  };
}
