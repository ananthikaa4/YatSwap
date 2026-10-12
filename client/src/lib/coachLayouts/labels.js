/**
 * Berth-type and travel-class labels. Single source for the UI:
 * src/utils/constants.js re-exports these as BERTH_LABELS / TRAVEL_CLASSES.
 * Plain ESM with no Vite-only imports, so `node --test` can load it.
 */

/** Human label for each berth / seat code (same codes as server BERTH_TYPES). */
export const TYPE_LABELS = Object.freeze({
  LB: 'Lower',
  MB: 'Middle',
  UB: 'Upper',
  SL: 'Side Lower',
  SU: 'Side Upper',
  WS: 'Window',
  MS: 'Middle Seat',
  AS: 'Aisle',
});

/** Travel-class dropdown options; values mirror server TRAVEL_CLASSES. */
export const CLASS_OPTIONS = Object.freeze(
  [
    { value: 'SL', label: 'Sleeper (SL)' },
    { value: '3A', label: 'AC 3 Tier (3A)' },
    { value: '2A', label: 'AC 2 Tier (2A)' },
    { value: '1A', label: 'First AC (1A)' },
    { value: 'CC', label: 'AC Chair Car (CC)' },
    { value: '2S', label: 'Second Sitting (2S)' },
    { value: 'EC', label: 'AC Executive Chair Car (EC)' },
    { value: '3E', label: 'AC 3 Tier Economy (3E)' },
  ].map((o) => Object.freeze(o))
);
