/**
 * HttpPnrProvider - talks to a third-party PNR status API.
 *
 * Enabled with PNR_PROVIDER=http plus PNR_API_URL / PNR_API_KEY. Because
 * every vendor returns a slightly different shape, `#normalise` maps the
 * response onto our own PnrResult contract; that is the only method that
 * needs editing when the vendor changes.
 */
'use strict';

const axios = require('axios');
const PnrProvider = require('./PnrProvider');
const env = require('../../config/env');
const { berthTypeFor } = require('../../utils/berth');

class HttpPnrProvider extends PnrProvider {
  constructor() {
    super();
    this.http = axios.create({
      baseURL: env.pnr.apiUrl,
      timeout: 8000,
      headers: env.pnr.apiKey
        ? { 'x-api-key': env.pnr.apiKey, Authorization: `Bearer ${env.pnr.apiKey}` }
        : {},
    });
  }

  get name() {
    return 'http';
  }

  async fetchPnr(rawPnr) {
    const pnr = String(rawPnr || '').trim();
    if (!this.isValidPnr(pnr)) {
      const err = new Error('PNR must be exactly 10 digits');
      err.statusCode = 422;
      throw err;
    }
    if (!env.pnr.apiUrl) {
      const err = new Error('PNR_API_URL is not configured');
      err.statusCode = 503;
      throw err;
    }

    try {
      const { data } = await this.http.get(`/${pnr}`);
      return this.#normalise(pnr, data);
    } catch (e) {
      const err = new Error(
        e.response?.status === 404
          ? 'PNR not found with the upstream provider'
          : 'PNR lookup service is unavailable right now'
      );
      err.statusCode = e.response?.status === 404 ? 404 : 502;
      throw err;
    }
  }

  /** Map a vendor payload onto our PnrResult shape. */
  // eslint-disable-next-line class-methods-use-this
  #normalise(pnr, raw) {
    const d = raw?.data || raw || {};
    const travelClass = d.class || d.journeyClass || 'SL';

    const passengers = (d.passengers || d.passengerList || []).map((p) => {
      const berthNo = Number(p.berthNo ?? p.bookingBerthNo ?? 0);
      return {
        name: p.name || p.passengerName || 'PASSENGER',
        coach: String(p.coach ?? p.bookingCoachId ?? '').toUpperCase(),
        berthNo,
        berthType:
          p.berthType || p.bookingBerthCode || berthTypeFor(travelClass, berthNo),
        status: p.currentStatus || p.bookingStatus || 'CNF',
      };
    });

    return {
      pnr,
      trainNo: String(d.trainNo || d.trainNumber || ''),
      trainName: d.trainName || '',
      journeyDate: new Date(d.journeyDate || d.dateOfJourney || Date.now()).toISOString(),
      travelClass,
      fromStn: String(d.from || d.boardingPoint || '').toUpperCase(),
      toStn: String(d.to || d.destinationStation || '').toUpperCase(),
      departureTime: d.departureTime || '',
      bookingStatus: passengers[0]?.status || 'CNF',
      chartPrepared: Boolean(d.chartPrepared),
      passengers,
      provider: 'http',
    };
  }
}

module.exports = HttpPnrProvider;
