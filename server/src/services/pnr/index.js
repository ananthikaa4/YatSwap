/**
 * PNR provider factory.
 *
 * The rest of the codebase only ever imports `getPnrProvider()`, so swapping
 * the mock for a real API is a one-line env change (PNR_PROVIDER=http).
 */
'use strict';

const env = require('../../config/env');
const MockPnrProvider = require('./MockPnrProvider');
const HttpPnrProvider = require('./HttpPnrProvider');

let instance = null;

function getPnrProvider() {
  if (instance) return instance;
  instance = env.pnr.provider === 'http' ? new HttpPnrProvider() : new MockPnrProvider();
  return instance;
}

module.exports = { getPnrProvider, MockPnrProvider, HttpPnrProvider };
