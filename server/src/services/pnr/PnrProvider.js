/**
 * PnrProvider - the interface every PNR source must implement.
 *
 * Having an interface (instead of calling an API inline) means the project
 * can be demoed offline with MockPnrProvider and switched to a paid API by
 * changing a single environment variable.
 */
'use strict';

/**
 * @typedef {Object} PnrPassenger
 * @property {string} name
 * @property {string} coach      e.g. "S4"
 * @property {number} berthNo
 * @property {string} berthType  LB|MB|UB|SL|SU|WS|MS|AS
 * @property {string} status     CNF|RAC|WL
 */

/**
 * @typedef {Object} PnrResult
 * @property {string} pnr
 * @property {string} trainNo
 * @property {string} trainName
 * @property {string} journeyDate ISO date string
 * @property {string} travelClass
 * @property {string} fromStn
 * @property {string} toStn
 * @property {string} departureTime
 * @property {string} bookingStatus
 * @property {string} chartPrepared
 * @property {PnrPassenger[]} passengers
 */

class PnrProvider {
  /** Machine name, surfaced in /api/health for debugging. */
  get name() {
    return 'abstract';
  }

  /**
   * Look a PNR up.
   * @param {string} _pnr 10 digit PNR
   * @returns {Promise<PnrResult>}
   */
  // eslint-disable-next-line class-methods-use-this, no-unused-vars
  async fetchPnr(_pnr) {
    throw new Error('PnrProvider.fetchPnr() must be implemented by a subclass');
  }

  /** Shared format check so every provider rejects junk the same way. */
  // eslint-disable-next-line class-methods-use-this
  isValidPnr(pnr) {
    return /^\d{10}$/.test(String(pnr || '').trim());
  }
}

module.exports = PnrProvider;
